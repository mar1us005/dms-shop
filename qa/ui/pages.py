"""Page Objects for the storefront: each class knows the selectors of one page, the tests only describe behaviour."""
import os

from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

BASE_URL = os.environ.get("SHOP_URL", "http://127.0.0.1:3000").rstrip("/")
WAIT = 10


class Page:
    path = "/"

    def __init__(self, driver, language="ro"):
        self.driver, self.language = driver, language
        self.wait = WebDriverWait(driver, WAIT)

    def open(self, query=""):
        self.driver.get(f"{BASE_URL}/{self.language}{self.path}{query}")
        self.wait.until(lambda d: d.execute_script("return document.readyState") == "complete")
        return self

    def text_of(self, css):
        return self.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, css))).text

    def wait_text(self, css, text):
        self.wait.until(EC.text_to_be_present_in_element((By.CSS_SELECTOR, css), text))

    @property
    def cart_count(self):
        return self.driver.find_element(By.ID, "cart-count").text

    def wait_cart_count(self, value):
        # an empty cart hides the badge number, so 0 may show as an empty text
        accepted = {str(value), ""} if value == 0 else {str(value)}
        self.wait.until(lambda d: d.find_element(By.ID, "cart-count").text.strip() in accepted)


class CatalogPage(Page):
    path = "/catalog.html"

    def search(self, term):
        box = self.wait.until(EC.element_to_be_clickable((By.ID, "search")))
        box.clear()
        box.send_keys(term, Keys.ENTER)
        return self

    def result_count(self):
        return self.text_of("#catalog-count")

    def card_titles(self):
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "#catalog-grid article")))
        return [card.text.split("\n")[0] for card in self.driver.find_elements(By.CSS_SELECTOR, "#catalog-grid article")]


class ProductPage(Page):
    path = "/product.html"

    def open_product(self, product_id):
        return self.open(f"?id={product_id}")

    def title(self):
        return self.text_of("h1.product-page-title")

    def details(self):
        return self.text_of("#product-content")

    def add_to_cart(self):
        self.wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "#product-buy button.button"))).click()


class CartPage(Page):
    path = "/cart.html"

    def _button(self, label):
        return self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, f'#cart-page-content button[aria-label="{label}"]')))

    def content(self):
        return self.text_of("#cart-page-content")

    def total(self):
        return self.text_of(".bon-total strong")

    def quantity(self, product_id):
        return self.driver.find_element(By.ID, f"qty-p-{product_id}").get_attribute("value")

    def increase(self):
        self._button("Mai mult").click()

    def can_increase(self):
        return self._button("Mai mult").get_attribute("aria-disabled") != "true"

    def remove(self, product_name):
        self._button(f"Elimină: {product_name}").click()


class AccountPage(Page):
    path = "/account.html"

    def log_in(self, email, password):
        form = self.wait.until(EC.visibility_of_element_located((By.ID, "dms-account-login-form")))
        form.find_element(By.NAME, "email").send_keys(email)
        form.find_element(By.NAME, "password").send_keys(password)
        form.find_element(By.NAME, "password").send_keys(Keys.ENTER)

    def wait_message(self, text):
        self.wait.until(lambda d: text in d.find_element(By.TAG_NAME, "body").text)
