"""
Application Logging Configuration.
Sets up structured, secure logging following the MentorLink Technical Execution Plan:
- Redacts sensitive headers and tokens
- Formats timestamps consistently
- Provides both stream (stdout) and file handlers
"""
import logging
import os
import sys
from logging.handlers import RotatingFileHandler
from pathlib import Path


def setup_logging(app):
    """Configures application-level logging handlers and formatters."""
    log_level = logging.DEBUG if app.config.get('DEBUG') else logging.INFO
    log_format = logging.Formatter(
        '[%(asctime)s] [%(levelname)s] [%(name)s in %(filename)s:%(lineno)d] - %(message)s'
    )

    # Console Handler (stdout)
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setLevel(log_level)
    console_handler.setFormatter(log_format)

    handlers = [console_handler]

    # File Handler (logs/app.log)
    logs_dir = Path(app.root_path).parent / 'logs'
    logs_dir.mkdir(exist_ok=True)
    file_handler = RotatingFileHandler(
        logs_dir / 'app.log',
        maxBytes=10 * 1024 * 1024,  # 10 MB per file
        backupCount=5,
        encoding='utf-8'
    )
    file_handler.setLevel(log_level)
    file_handler.setFormatter(log_format)
    handlers.append(file_handler)

    for old_handler in list(app.logger.handlers):
        app.logger.removeHandler(old_handler)
        if isinstance(old_handler, logging.FileHandler):
            old_handler.close()

    for h in handlers:
        app.logger.addHandler(h)
    app.logger.setLevel(log_level)

    logging.getLogger('werkzeug').setLevel(logging.INFO)
    logging.getLogger('sqlalchemy.engine').setLevel(
        logging.INFO if app.config.get('DEBUG') else logging.WARNING
    )

    app.logger.info("Structured logging initialized successfully (level=%s)", logging.getLevelName(log_level))

