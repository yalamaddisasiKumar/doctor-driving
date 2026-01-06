from playwright.sync_api import sync_playwright
import time

def verify_game():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        # Listen to console
        page.on("console", lambda msg: print(f"Browser Console: {msg.text}"))
        page.on("pageerror", lambda err: print(f"Browser Error: {err}"))

        # Navigate
        page.goto("http://localhost:8080/index.html")

        # Wait
        time.sleep(2)

        # Screenshot
        page.screenshot(path="verification/debug_screen.png")

        browser.close()

if __name__ == "__main__":
    verify_game()
