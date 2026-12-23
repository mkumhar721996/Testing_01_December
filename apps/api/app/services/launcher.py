from pydantic import SecretStr


def launch_run(run_id: int, credentials: dict[str, SecretStr]) -> None:
    """Hand a started run and ARC's test credentials to execution.

    Placeholder: the execution epic replaces it. The credentials stay in memory only.
    """
