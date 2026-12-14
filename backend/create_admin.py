import sqlite3
from getpass import getpass

from werkzeug.security import generate_password_hash

from database import get_connection, initialize_database


def main() -> None:
    initialize_database()

    print("Create a local ELAS admin account.")
    full_name = input("Admin full name: ").strip()
    email = input("Admin email: ").strip().lower()

    if len(full_name) < 2:
        print("Error: enter a name with at least 2 characters.")
        return

    if "@" not in email or len(email) > 254:
        print("Error: enter a valid email address.")
        return

    password = getpass("Admin password (at least 12 characters): ")
    confirmation = getpass("Confirm admin password: ")

    if len(password) < 12:
        print("Error: password must be at least 12 characters.")
        return

    if password != confirmation:
        print("Error: passwords do not match.")
        return

    password_hash = generate_password_hash(password, method="scrypt")

    try:
        with get_connection() as connection:
            existing_user = connection.execute(
                "SELECT role FROM users WHERE email = ?",
                (email,),
            ).fetchone()

            if existing_user:
                print(
                    "Error: that email already has an account. "
                    "Use a different email for the admin account."
                )
                return

            connection.execute(
                """
                INSERT INTO users (full_name, email, password_hash, role)
                VALUES (?, ?, ?, 'admin')
                """,
                (full_name, email, password_hash),
            )
    except sqlite3.IntegrityError:
        print("Error: the admin account could not be created.")
        return

    print("Admin account created. The password was not displayed or stored as plain text.")


if __name__ == "__main__":
    main()