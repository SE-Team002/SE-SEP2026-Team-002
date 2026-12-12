"""Send one test email with the SMTP settings in backend/.env.

Usage (from the backend folder):
    python scripts/send_test_email.py you@example.com
"""

import logging
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import create_app  # noqa: E402
from app.services import mailer  # noqa: E402


def main():
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    if len(sys.argv) != 2 or "@" not in sys.argv[1]:
        print("Usage: python scripts/send_test_email.py you@example.com")
        return 2
    app = create_app()
    with app.app_context():
        config = app.config
        if not config.get("MAIL_ENABLED"):
            print("MAIL_ENABLED is false in .env; set it to true first.")
            return 1
        print(f"Sending via {config['SMTP_HOST']}:{config['SMTP_PORT']} as {config['MAIL_FROM_EMAIL']} ...")
        item = {
            "to": sys.argv[1],
            "subject": "MentorLink: test email",
            "text": "This is a test email from MentorLink. If you can read it, email notifications work.",
            "html": "<p>This is a test email from <b>MentorLink</b>. If you can read it, email notifications work.</p>",
            "settings": mailer._settings(),
        }
        mailer._smtp_send([item])  # same code path as real notifications, run in the foreground
        print("Done. Check the inbox (and the spam folder). Any error is printed above.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
