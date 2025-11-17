"""
Runner script for Dynamic Testing API with SSL/TLS support.
Serves the application on port 14003 with HTTPS using certificates from SSL_CERTS folder.
"""

import uvicorn
import os
from pathlib import Path

def main():
    # Get the directory where this script is located
    script_dir = Path(__file__).parent
    
    # Path to SSL certificates
    ssl_certs_dir = script_dir / "SSL_CERTS"
    key_file = ssl_certs_dir / "key.pem"
    cert_file = ssl_certs_dir / "cert.pem"
    
    # Check if SSL certificates exist
    if not key_file.exists():
        raise FileNotFoundError(
            f"SSL key file not found at {key_file}. "
            "Please ensure SSL_CERTS/key.pem exists."
        )
    
    if not cert_file.exists():
        raise FileNotFoundError(
            f"SSL certificate file not found at {cert_file}. "
            "Please ensure SSL_CERTS/cert.pem exists."
        )
    
    # Configuration
    host = "0.0.0.0"  # Listen on all interfaces
    port = 14003
    app_module = "main:app"
    
    print("=" * 60)
    print("Dynamic Testing API Server")
    print("=" * 60)
    print(f"Starting server on https://{host}:{port}")
    print(f"SSL Key: {key_file}")
    print(f"SSL Cert: {cert_file}")
    print("=" * 60)
    print("\nPress CTRL+C to stop the server\n")
    
    # Run uvicorn with SSL
    uvicorn.run(
        app_module,
        host=host,
        port=port,
        ssl_keyfile=str(key_file),
        ssl_certfile=str(cert_file),
        reload=True,  # Enable auto-reload on code changes
        log_level="info"
    )

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\nServer stopped by user.")
    except FileNotFoundError as e:
        print(f"\nError: {e}")
        print("\nPlease ensure the SSL_CERTS folder contains:")
        print("  - key.pem")
        print("  - cert.pem")
    except Exception as e:
        print(f"\nError starting server: {e}")
        raise

