from mangum import Mangum

if __package__:
    from .fogguard.api import app
else:  # SAM packages the contents of app/ at the Lambda task root
    from fogguard.api import app

handler = Mangum(app, lifespan="off")
