
from fastapi.testclient import TestClient


ORIGIN = {"Origin": "http://localhost:3000"}

PASSWORD = "StrongPassword123!"


def create_user_and_login(client: TestClient, email: str):
    # Register user
    register_response = client.post(
        "/register",
        json={
            "email": email,
            "password": PASSWORD,
        },
        headers=ORIGIN,
    )

    assert register_response.status_code == 200

    # Login user
    login_response = client.post(
        "/login",
        json={
            "email": email,
            "password": PASSWORD,
        },
        headers=ORIGIN,
    )

    assert login_response.status_code == 200


def create_letter(client: TestClient):
    return client.post(
        "/letters",
        json={
            "sender_name": "Bhupendra",
            "recipient_name": "Friend",
            "relationship": "Friend",
            "content": "Thank you for being there for me.",
        },
        headers=ORIGIN,
    )


def test_create_letter_successfully(client):
    create_user_and_login(client, "user1@example.com")

    response = create_letter(client)

    assert response.status_code == 200
    assert response.json()["message"] == "Letter saved successfully"
    assert "id" in response.json()


def test_get_saved_letters(client):
    create_user_and_login(client, "user1@example.com")

    create_letter(client)

    response = client.get("/letters")

    assert response.status_code == 200
    assert len(response.json()) == 1

    letter = response.json()[0]

    assert letter["sender_name"] == "Bhupendra"
    assert letter["recipient_name"] == "Friend"
    assert letter["relationship"] == "Friend"
    assert letter["content"] == "Thank you for being there for me."


def test_user_cannot_see_another_users_letters(client):
    # First user creates a letter.
    create_user_and_login(client, "user1@example.com")
    create_letter(client)

    # Logout first user.
    client.post("/logout", headers=ORIGIN)

    # Second user logs in.
    create_user_and_login(client, "user2@example.com")

    response = client.get("/letters")

    assert response.status_code == 200
    assert response.json() == []


def test_create_letter_without_authentication(client):
    response = create_letter(client)

    assert response.status_code == 401


def test_get_letters_without_authentication(client):
    response = client.get("/letters")

    assert response.status_code == 401


def test_create_incomplete_letter(client):
    create_user_and_login(client, "user1@example.com")

    response = client.post(
        "/letters",
        json={
            "sender_name": "Bhupendra",
            "recipient_name": "",
            "relationship": "Friend",
            "content": "Hello!",
        },
        headers=ORIGIN,
    )

    # Pydantic rejects empty strings because of min_length=1.
    assert response.status_code == 422


def test_delete_letter_successfully(client):
    create_user_and_login(client, "user1@example.com")

    create_response = create_letter(client)
    letter_id = create_response.json()["id"]

    delete_response = client.delete(
        f"/letters/{letter_id}",
        headers=ORIGIN,
    )

    assert delete_response.status_code == 200
    assert delete_response.json()["message"] == "Letter deleted successfully"

    # Verify that the letter is gone.
    response = client.get("/letters")
    assert response.json() == []


def test_user_cannot_delete_another_users_letter(client):
    # First user creates a letter.
    create_user_and_login(client, "user1@example.com")

    create_response = create_letter(client)
    letter_id = create_response.json()["id"]

    # Logout first user.
    client.post("/logout", headers=ORIGIN)

    # Second user logs in.
    create_user_and_login(client, "user2@example.com")

    delete_response = client.delete(
        f"/letters/{letter_id}",
        headers=ORIGIN,
    )

    assert delete_response.status_code == 404
    assert delete_response.json()["detail"] == "Letter not found"


def test_delete_nonexistent_letter(client):
    create_user_and_login(client, "user1@example.com")

    response = client.delete(
        "/letters/999999",
        headers=ORIGIN,
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Letter not found"

