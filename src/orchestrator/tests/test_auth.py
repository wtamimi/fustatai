async def test_signup_login_me(client):
    response = await client.post("/auth/signup", json={"username": "alice_auth", "password": "password123"})
    assert response.status_code == 201
    token = response.json()["access_token"]

    assert (await client.post("/auth/signup", json={"username": "ALICE_auth", "password": "password123"})).status_code == 409
    assert (await client.post("/auth/login", json={"username": "alice_auth", "password": "nope-nope"})).status_code == 401

    login = await client.post("/auth/login", json={"username": "alice_auth", "password": "password123"})
    assert login.status_code == 200

    me = await client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.json()["username"] == "alice_auth"
    assert me.json()["is_demo"] is False


async def test_validation(client):
    assert (await client.post("/auth/signup", json={"username": "ab", "password": "password123"})).status_code == 422
    assert (await client.post("/auth/signup", json={"username": "bob_short", "password": "short"})).status_code == 422


async def test_demo_user(client):
    response = await client.post("/auth/demo")
    assert response.status_code == 200
    assert response.json()["user"]["is_demo"] is True
    # Nobody can sign in to the shared demo account with a password.
    assert (await client.post("/auth/login", json={"username": "demo", "password": "!"})).status_code == 401


async def test_requires_token(client):
    for path in ("/agents/", "/api-keys/", "/skills/", "/apps/", "/orchestrators/", "/mcp-servers/"):
        assert (await client.get(path)).status_code == 401
    assert (await client.get("/agents/", headers={"Authorization": "Bearer junk"})).status_code == 401
