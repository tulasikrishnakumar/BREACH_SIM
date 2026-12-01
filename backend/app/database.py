import os
from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker

raw_db_url = os.getenv("DATABASE_URL", "sqlite:///./app.db")

# Fix legacy postgres:// URL format provided by Render/Heroku/Fly/Supabase for SQLAlchemy 1.4+
if raw_db_url.startswith("postgres://"):
    raw_db_url = raw_db_url.replace("postgres://", "postgresql://", 1)

DATABASE_URL = raw_db_url

engine_kwargs = {
    "pool_pre_ping": True,
}

if DATABASE_URL.startswith("sqlite"):
    engine_kwargs["connect_args"] = {"check_same_thread": False, "timeout": 30.0}

engine = create_engine(DATABASE_URL, **engine_kwargs)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

Base = declarative_base()


def init_db():
    # Import models here so SQLAlchemy registers all tables before create_all.
    from app.models import campaign, credential, event, user, organization, risk_profile, training, reporter, remediator, cxo_cohort, ciso_review  # noqa: F401

    if DATABASE_URL.startswith("sqlite"):
        try:
            with engine.connect() as conn:
                conn.execute(text("PRAGMA journal_mode=WAL;"))
                conn.execute(text("PRAGMA synchronous=NORMAL;"))
        except Exception as e:
            print(f"[-] SQLite WAL mode configuration: {e}")

    Base.metadata.create_all(bind=engine)

    # 🟢 DYNAMIC MIGRATION: Ensure subject, template, and dispatch tracking columns exist
    from sqlalchemy import inspect
    inspector = inspect(engine)
    try:
        columns = [col["name"] for col in inspector.get_columns("campaigns")]
        with engine.begin() as conn:
            if "subject" not in columns:
                conn.execute(text("ALTER TABLE campaigns ADD COLUMN subject VARCHAR"))
                print("[*] Database Migration: Added 'subject' column to 'campaigns' table.")
            if "template" not in columns:
                conn.execute(text("ALTER TABLE campaigns ADD COLUMN template VARCHAR"))
                print("[*] Database Migration: Added 'template' column to 'campaigns' table.")
            if "dispatch_mode" not in columns:
                conn.execute(text("ALTER TABLE campaigns ADD COLUMN dispatch_mode VARCHAR DEFAULT 'sprint'"))
                print("[*] Database Migration: Added 'dispatch_mode' column to 'campaigns' table.")
            if "total_targets" not in columns:
                conn.execute(text("ALTER TABLE campaigns ADD COLUMN total_targets INTEGER DEFAULT 0"))
                print("[*] Database Migration: Added 'total_targets' column to 'campaigns' table.")
            if "dispatched_targets" not in columns:
                conn.execute(text("ALTER TABLE campaigns ADD COLUMN dispatched_targets INTEGER DEFAULT 0"))
                print("[*] Database Migration: Added 'dispatched_targets' column to 'campaigns' table.")

        # 🟢 DYNAMIC MIGRATION: Ensure enterprise auth columns exist on organizations table
        org_columns = [col["name"] for col in inspector.get_columns("organizations")]
        with engine.begin() as conn:
            if "auth_provider" not in org_columns:
                conn.execute(text("ALTER TABLE organizations ADD COLUMN auth_provider VARCHAR DEFAULT 'local'"))
                print("[*] Database Migration: Added 'auth_provider' column to 'organizations' table.")
            if "google_id" not in org_columns:
                conn.execute(text("ALTER TABLE organizations ADD COLUMN google_id VARCHAR"))
                print("[*] Database Migration: Added 'google_id' column to 'organizations' table.")
            if "profile_picture" not in org_columns:
                conn.execute(text("ALTER TABLE organizations ADD COLUMN profile_picture VARCHAR"))
                print("[*] Database Migration: Added 'profile_picture' column to 'organizations' table.")
            if "failed_login_attempts" not in org_columns:
                conn.execute(text("ALTER TABLE organizations ADD COLUMN failed_login_attempts INTEGER DEFAULT 0"))
                print("[*] Database Migration: Added 'failed_login_attempts' column to 'organizations' table.")
            if "locked_until" not in org_columns:
                conn.execute(text("ALTER TABLE organizations ADD COLUMN locked_until TIMESTAMP"))
                print("[*] Database Migration: Added 'locked_until' column to 'organizations' table.")
            if "last_login_at" not in org_columns:
                conn.execute(text("ALTER TABLE organizations ADD COLUMN last_login_at TIMESTAMP"))
                print("[*] Database Migration: Added 'last_login_at' column to 'organizations' table.")
            if "last_login_ip" not in org_columns:
                conn.execute(text("ALTER TABLE organizations ADD COLUMN last_login_ip VARCHAR"))
                print("[*] Database Migration: Added 'last_login_ip' column to 'organizations' table.")
            if "username" not in org_columns:
                conn.execute(text("ALTER TABLE organizations ADD COLUMN username VARCHAR"))
                print("[*] Database Migration: Added 'username' column to 'organizations' table.")
            if "role" not in org_columns:
                conn.execute(text("ALTER TABLE organizations ADD COLUMN role VARCHAR DEFAULT 'viewer'"))
                print("[*] Database Migration: Added 'role' column to 'organizations' table.")

        # 🟢 Ensure composite indexes exist on employees table for fast 35k regional heatmaps
        try:
            emp_indexes = [idx["name"] for idx in inspector.get_indexes("employees")]
            with engine.begin() as conn:
                if "idx_emp_region_risk" not in emp_indexes:
                    conn.execute(text("CREATE INDEX IF NOT EXISTS idx_emp_region_risk ON employees (region, risk_level)"))
                if "idx_emp_dept_risk" not in emp_indexes:
                    conn.execute(text("CREATE INDEX IF NOT EXISTS idx_emp_dept_risk ON employees (department, risk_level)"))
                if "idx_emp_repeat_score" not in emp_indexes:
                    conn.execute(text("CREATE INDEX IF NOT EXISTS idx_emp_repeat_score ON employees (is_repeat_clicker, risk_score)"))
                if "idx_emp_branch_region" not in emp_indexes:
                    conn.execute(text("CREATE INDEX IF NOT EXISTS idx_emp_branch_region ON employees (branch, region)"))
        except Exception as idx_err:
            print(f"[-] Index creation notice: {idx_err}")
    except Exception as e:
        print(f"[-] Database migration warning: {e}")

