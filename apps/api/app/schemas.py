from datetime import datetime

from pydantic import BaseModel, ConfigDict, SecretStr, computed_field, field_validator


class RunCreate(BaseModel):
    instructions: str
    username: SecretStr
    password: SecretStr

    @field_validator("instructions")
    @classmethod
    def instructions_not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Describe what to test.")
        return value


class RunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: str
    instructions: str
    created_at: datetime

    @computed_field
    @property
    def key(self) -> str:
        return f"RUN-{self.id}"
