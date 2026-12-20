
import re
import secrets

import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.core.security import (
    SECRET_KEY,
    ALGORITHM,
    create_access_token,
    hash_password,
    verify_password,
)
from app.schemas.auth import (
    AuthResponse,
    SigninRequest,
    SignupRequest,
    GoogleAuthRequest,
    UserResponse,
)
from app.services.google_auth import verify_google_token


router = APIRouter(prefix="/auth", tags=["Authentication"])

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired authentication token.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if credentials is None:
        raise unauthorized

    try:
        payload = jwt.decode(
            credentials.credentials,
            SECRET_KEY,
            algorithms=[ALGORITHM],
            options={"require": ["sub", "exp"]},
        )
        user_id = int(payload["sub"])

    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=401,
            detail="Access token expired. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=401,
            detail="Invalid access token. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    except (ValueError, TypeError, KeyError):
        raise unauthorized

    user = db.query(User).filter(User.id == user_id).first()

    if user is None or not user.is_active:
        raise unauthorized

    return user


# --------------------------------------------------
# NORMAL EMAIL/PASSWORD REGISTRATION
# --------------------------------------------------

@router.post(
    "/signup",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
def signup(
    data: SignupRequest,
    db: Session = Depends(get_db),
):
    name = data.name.strip()
    email = data.email.strip().lower()
    company_name = data.company_name.strip()
    employee_role = data.employee_role.strip()

    if len(name) < 2:
        raise HTTPException(
            status_code=400,
            detail="Name must contain at least 2 characters.",
        )

    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(
            status_code=400,
            detail="Please enter a valid email address.",
        )

    if not company_name:
        raise HTTPException(
            status_code=400,
            detail="Company name is required.",
        )

    if not employee_role:
        raise HTTPException(
            status_code=400,
            detail="Employee role is required.",
        )

    existing_user = (
        db.query(User)
        .filter(User.email == email)
        .first()
    )

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists.",
        )

    user = User(
        name=name,
        email=email,
        password_hash=hash_password(data.password),
        company_name=company_name,
        employee_role=employee_role,
        auth_provider="local",
    )

    try:
        db.add(user)
        db.commit()
        db.refresh(user)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists.",
        )

    token = create_access_token(user.id)

    return AuthResponse(
        message="Account created successfully.",
        access_token=token,
        user=UserResponse.model_validate(user),
    )


# --------------------------------------------------
# NORMAL EMAIL/PASSWORD SIGN-IN
# --------------------------------------------------

@router.post("/signin", response_model=AuthResponse)
def signin(
    data: SigninRequest,
    db: Session = Depends(get_db),
):
    email = data.email.strip().lower()

    user = db.query(User).filter(User.email == email).first()

    if (
        user is None
        or not verify_password(data.password, user.password_hash)
        or not user.is_active
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password.",
        )

    token = create_access_token(user.id)

    return AuthResponse(
        message="Signed in successfully.",
        access_token=token,
        user=UserResponse.model_validate(user),
    )


# --------------------------------------------------
# GET CURRENT USER
# --------------------------------------------------

@router.get("/me", response_model=UserResponse)
def get_me(
    current_user: User = Depends(get_current_user),
):
    return current_user


# --------------------------------------------------
# SIGN OUT
# --------------------------------------------------

@router.post("/signout")
def signout():
    return {
        "message": (
            "Sign out on the client by deleting the stored access token."
        )
    }


# --------------------------------------------------
# GOOGLE SIGN-IN / REGISTRATION
# --------------------------------------------------

@router.post("/google", response_model=AuthResponse)
def google_signin(
    data: GoogleAuthRequest,
    db: Session = Depends(get_db),
):
    # 1. Verify Google identity
    try:
        identity = verify_google_token(data.credential)

    except ValueError as exc:
        raise HTTPException(
            status_code=401,
            detail=str(exc),
        )

    google_id = identity["google_id"]
    email = identity["email"].strip().lower()
    name = identity["name"].strip()

    # 2. Find an existing Google account
    user = (
        db.query(User)
        .filter(User.google_id == google_id)
        .first()
    )

    if user:
        if not user.is_active:
            raise HTTPException(
                status_code=403,
                detail="Your account is inactive.",
            )

        token = create_access_token(user.id)

        return AuthResponse(
            message="Google sign-in successful.",
            access_token=token,
            user=UserResponse.model_validate(user),
        )

    # 3. Check for an existing email account
    existing_user = (
        db.query(User)
        .filter(User.email == email)
        .first()
    )

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail=(
                "An account with this email already exists. "
                "Please sign in using your existing login method."
            ),
        )

    # 4. Require organization details for new Google registrations
    company_name = (data.company_name or "").strip()
    employee_role = (data.employee_role or "").strip()

    if not company_name or not employee_role:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "PROFILE_REQUIRED",
                "message": (
                    "Please provide your company name "
                    "and employee role to complete registration."
                ),
            },
        )

    # 5. Create new Google account
    user = User(
        name=name,
        email=email,
        password_hash=hash_password(
            secrets.token_urlsafe(48)
        ),
        company_name=company_name,
        employee_role=employee_role,
        google_id=google_id,
        auth_provider="google",
    )

    try:
        db.add(user)
        db.commit()
        db.refresh(user)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="This account could not be created. Please try again.",
        )

    # 6. Issue ConstructSafe JWT
    token = create_access_token(user.id)

    return AuthResponse(
        message="Google account created successfully.",
        access_token=token,
        user=UserResponse.model_validate(user),
    )
