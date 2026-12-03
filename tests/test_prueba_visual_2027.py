"""QA of the isolated visual preview; the production page remains authoritative."""
import unittest
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PAGE = (ROOT / "v2/propuesta-2027/prueba-visual/index.html").read_text(encoding="utf-8")

class PruebaVisual2027(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(headless=True)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def test_visual_and_dynamic_values(self):
        page = self.browser.new_page(viewport={"width": 1366, "height": 850})
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.set_content(PAGE)
        def n(id):
            return int("".join(c for c in page.locator("#"+id).inner_text() if c.isdigit()))
        self.assertEqual(n("pa-annual"), 2019472579)
        self.assertEqual(n("pb-annual"), 4073215440)
        self.assertEqual(n("delta-annual"), 2053742861)
        self.assertEqual(n("pa-roles"),22039)
        self.assertEqual(n("pb-roles"),44452)
        self.assertEqual(n("delta-quotas"),89652)
        self.assertEqual(n("net-b"),n("pa-annual"))
        self.assertEqual(n("net-initial-copy"),n("pb-annual"))
        page.locator("#pc-beneficio").evaluate("(e)=>{e.value=0;e.dispatchEvent(new Event('input'))}")
        self.assertEqual(n("net-down"),342336293)
        self.assertEqual(n("pb-annual"),4073215440)
        page.locator("#pc-tgr").evaluate("(e)=>{e.value=0;e.dispatchEvent(new Event('input'))}")
        self.assertEqual(n("net-down"),0)
        self.assertEqual(n("net-b"),n("pb-annual"))
        page.locator("summary").first.click()
        page.locator("#pc-base").select_option("original")
        self.assertEqual(n("pa-roles"),22008)
        page.locator("#pc-tarifa").fill("1")
        self.assertEqual(n("pb-annual"),44452*72151)
        self.assertEqual(n("net-initial-copy"),n("pb-annual"))
        page.locator("#reset").click()
        self.assertEqual(n("net-b"),2019472579)
        self.assertEqual(n("pb-annual"),4073215440)
        self.assertEqual(page.locator("#pc-grupos tr").count(),6)
        self.assertEqual(page.locator("#pc-resultados tr").count(),12)
        self.assertFalse(errors)
        page.close()

    def test_responsive_and_public_scope(self):
        self.assertIn('noindex,nofollow',PAGE)
        self.assertNotIn('drive.google.com',PAGE)
        self.assertNotIn('mail.google.com',PAGE)
        for width in (390,768,1366):
            page=self.browser.new_page(viewport={"width":width,"height":850})
            page.set_content(PAGE)
            sw,cw=page.evaluate("()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]")
            self.assertLessEqual(sw,cw+2)
            self.assertTrue(page.locator("a[href='../#proyeccion-cargos']").first.is_visible())
            page.close()
