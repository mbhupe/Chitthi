
from fastapi.testclient import TestClient


ORIGIN = {"Origin": "http://localhost:3000"}

TEST_EMAIL = "bhupendra@example.com"
TEST_PASSWORD = "StrongPassword123!"


def register_user(client: TestClient):
    return client.post(
        "/register",
        json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD,
        },
        headers=ORIGIN,
    )


def login_user(client: TestClient):
    return client.post(
        "/login",
        json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD,
        },
        headers=ORIGIN,
    )


def test_register_successfully(client):
    response = register_user(client)

    assert response.status_code == 200
    assert response.json()["message"] == "Account created successfully"
    assert "user_id" in response.json()


def test_register_duplicate_email(client):
    first_response = register_user(client)
    second_response = register_user(client)

    assert first_response.status_code == 200
    assert second_response.status_code == 409
    assert second_response.json()["detail"] == (
        "An account with this email already exists."
    )


def test_register_short_password(client):
    response = client.post(
        "/register",
        json={
            "email": TEST_EMAIL,
            "password": "short",
        },
        headers=ORIGIN,
    )

    assert response.status_code == 422


def test_login_successfully(client):
    register_user(client)

    response = login_user(client)

    assert response.status_code == 200
    assert response.json()["message"] == "Login successful"
    assert response.json()["email"] == TEST_EMAIL
    assert "chithi_session" in response.cookies


def test_login_wrong_password(client):
    register_user(client)

    response = client.post(
        "/login",
        json={
            "email": TEST_EMAIL,
            "password": "WrongPassword123!",
        },
        headers=ORIGIN,
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Incorrect email or password."


def test_me_without_authentication(client):
    response = client.get("/me")

    assert response.status_code == 401


def test_me_with_valid_session(client):
    register_user(client)
    login_response = login_user(client)

    assert login_response.status_code == 200

    response = client.get("/me")

    assert response.status_code == 200
    assert response.json()["email"] == TEST_EMAIL
    assert "id" in response.json()


def test_logout_successfully(client):
    register_user(client)
    login_response = login_user(client)

    assert login_response.status_code == 200

    response = client.post("/logout", headers=ORIGIN)

    assert response.status_code == 200
    assert response.json()["message"] == "Logged out successfully"

    # The session should no longer authorize requests.
    me_response = client.get("/me")
    assert me_response.status_code == 401

