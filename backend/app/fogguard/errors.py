class Problem(Exception):
    def __init__(self, status, code, message):
        self.status = status
        self.detail = {
            "error": {
                "code": code,
                "message": message,
                "retryable": status in (429, 502, 503, 504),
            }
        }
