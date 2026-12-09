"""End-to-end tests of the storefront in a real browser (Selenium + unittest).

Run against a running shop: SHOP_URL=http://127.0.0.1:3000 python -m unittest discover -s qa/ui -v
Each test gets a fresh browser, so the cart (kept in localStorage) never leaks between tests.
A screenshot of every failed test is saved in qa/artifacts/.
"""
import os
import unittest
from pathlib import Path

from selenium import webdriver

from pages import AccountPage, CartPage, CatalogPage, ProductPage

ARTIFACTS = Path(__file__).resolve().parents[1] / "artifacts"
RYZEN = (2, "AMD Ryzen 7 7800X3D")  # demo catalog: 10.499 MDL, 3 in stock


def browser():
    options = webdriver.ChromeOptions()
    for argument in ("--headless=new", "--window-size=1366,900", "--no-sandbox", "--disable-dev-shm-usage"):
        options.add_argument(argument)
    if os.environ.get("CHROME_BINARY"):
        options.binary_location = os.environ["CHROME_BINARY"]
    return webdriver.Chrome(options=options)


class ShopTest(unittest.TestCase):
    def setUp(self):
        self.driver = browser()

    def tearDown(self):
        outcome = getattr(self, "_outcome", None)
        if outcome is not None and not outcome.success:
            ARTIFACTS.mkdir(exist_ok=True)
            self.driver.save_screenshot(str(ARTIFACTS / f"{self._testMethodName}.png"))
        self.driver.quit()


class CatalogTests(ShopTest):
    def test_search_by_url_finds_the_product(self):
        catalog = CatalogPage(self.driver).open("?q=Ryzen")
        catalog.wait_text("#catalog-count", "1 din 1")
        self.assertEqual(catalog.card_titles(), [RYZEN[1]])

    def test_search_box_finds_the_product(self):
        catalog = CatalogPage(self.driver).open().search("Ryzen")
        catalog.wait.until(lambda d: "q=Ryzen" in d.current_url)
        self.assertIn(RYZEN[1], catalog.card_titles())

    def test_subgroup_shows_only_its_products(self):
        catalog = CatalogPage(self.driver).open("?category=gpu")
        catalog.wait_text("#catalog-count", "1 din 1")
        self.assertEqual(catalog.card_titles(), ["GeForce RTX 4070 SUPER"])

    def test_russian_version(self):
        catalog = CatalogPage(self.driver, "ru").open("?q=Ryzen")
        catalog.wait_text("#catalog-count", "1 из 1")
        self.assertEqual(self.driver.execute_script("return document.documentElement.lang"), "ru")


class CartTests(ShopTest):
    def add_ryzen(self):
        product = ProductPage(self.driver).open_product(RYZEN[0])
        self.assertEqual(product.title(), RYZEN[1])
        product.add_to_cart()
        product.wait_cart_count(1)
        return CartPage(self.driver).open()

    def test_product_page_shows_price_and_stock(self):
        details = ProductPage(self.driver).open_product(RYZEN[0]).details()
        self.assertIn("10.499 MDL", details)
        self.assertIn("În stoc", details)

    def test_added_product_is_in_the_cart_with_the_right_total(self):
        cart = self.add_ryzen()
        self.assertIn(RYZEN[1], cart.content())
        self.assertEqual(cart.total(), "10.499 MDL")

    def test_quantity_updates_total_and_stops_at_stock(self):
        cart = self.add_ryzen()
        cart.increase()
        cart.wait_text(".bon-total strong", "20.998 MDL")
        cart.increase()
        cart.wait.until(lambda d: cart.quantity(RYZEN[0]) == "3")
        cart.wait.until(lambda d: not cart.can_increase())
        self.assertEqual(cart.total(), "31.497 MDL")

    def test_removing_the_last_product_empties_the_cart(self):
        cart = self.add_ryzen()
        cart.remove(RYZEN[1])
        cart.wait_text("#cart-page-content", "Coșul este încă gol")
        cart.wait_cart_count(0)


class AccountTests(ShopTest):
    def test_wrong_password_is_refused(self):
        account = AccountPage(self.driver).open()
        account.log_in("nimeni@exemplu.md", "parola-gresita-123")
        account.wait_message("Email sau parolă incorectă.")


if __name__ == "__main__":
    unittest.main()
