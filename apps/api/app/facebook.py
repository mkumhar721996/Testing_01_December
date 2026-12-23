from collections.abc import Callable
from dataclasses import dataclass

import httpx

from app.config import settings

GRAPH_URL = "https://graph.facebook.com"
TIMEOUT_SECONDS = 5.0


class FacebookLoginError(Exception):
    """The Facebook access token could not be verified."""


@dataclass(frozen=True)
class FacebookProfile:
    id: str
    name: str


FacebookVerifier = Callable[[str], FacebookProfile]


def verify_with_graph_api(access_token: str) -> FacebookProfile:
    """Check the token belongs to this app, then read the profile it grants."""
    try:
        with httpx.Client(base_url=GRAPH_URL, timeout=TIMEOUT_SECONDS) as http:
            debug = http.get(
                "/debug_token",
                params={
                    "input_token": access_token,
                    "access_token": f"{settings.facebook_app_id}|{settings.facebook_app_secret}",
                },
            )
            debug.raise_for_status()
            data = debug.json().get("data", {})
            if not data.get("is_valid") or data.get("app_id") != settings.facebook_app_id:
                raise FacebookLoginError("token is not valid for this app")
            me = http.get("/me", params={"fields": "id,name", "access_token": access_token})
            me.raise_for_status()
            profile = me.json()
            return FacebookProfile(id=str(profile["id"]), name=profile.get("name", ""))
    except (httpx.HTTPError, ValueError, KeyError) as error:
        raise FacebookLoginError(str(error)) from error


def get_facebook_verifier() -> FacebookVerifier:
    return verify_with_graph_api
