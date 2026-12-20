
from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class SignupRequest(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=8, max_length=128)
    company_name: str = Field(min_length=2, max_length=200)
    employee_role: str = Field(min_length=2, max_length=100)


class SigninRequest(BaseModel):
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    company_name: str | None = None
    employee_role: str | None = None
    auth_provider: str = "local"
    created_at: datetime


class AuthResponse(BaseModel):
    message: str
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class GoogleAuthRequest(BaseModel):
    credential: str = Field(min_length=1)
    company_name: str | None = Field(default=None, max_length=200)
    employee_role: str | None = Field(default=None, max_length=100)
