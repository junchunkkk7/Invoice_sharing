from app.auth.routes import bp as auth_bp

#__all__是Python的特殊变量，只对from xxx import生效
__all__ = ["auth_bp"]
