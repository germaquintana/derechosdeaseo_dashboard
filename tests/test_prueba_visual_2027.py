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
            return int("".join(c for c in page.locator("#"+id).text_content() if c.isdigit()))
        self.assertEqual(n("pa-annual"), 2019472579)
        self.assertEqual(n("pb-annual"), 4073215440)
        self.assertEqual(n("delta-annual"), 2053742861)
        self.assertEqual(n("pa-roles"),22039)
        self.assertEqual(n("pb-roles"),44452)
        self.assertEqual(n("delta-quotas"),89652)
        self.assertEqual(n("net-b"),n("pa-annual"))
        self.assertEqual(n("net-initial-copy"),n("pb-annual"))
        self.assertEqual(n("base-a"),n("pb-annual"))
        self.assertEqual(n("a-direct"),1711406568)
        self.assertEqual(n("a-tgr"),342336293)
        self.assertEqual(n("base-a")-n("a-direct")-n("a-tgr"),n("pa-annual"))
        self.assertEqual(n("net-initial-copy")-n("b-direct")-n("b-tgr"),n("net-b"))
        self.assertFalse(page.locator("#pc-resultados").is_visible())
        detail=page.locator("summary").filter(has_text="Detalle de cuotas y emisión inicial por canal")
        detail.click()
        self.assertTrue(page.locator("#pc-resultados").is_visible())
        self.assertEqual(n("delta-annual"),2053742861)
        detail.click()
        self.assertFalse(page.locator("#pc-resultados").is_visible())
        self.assertFalse(page.locator("#a-round").is_visible())
        self.assertFalse(page.locator("#b-round").is_visible())
        page.locator("#pc-beneficio").evaluate("(e)=>{e.value=0;e.dispatchEvent(new Event('input'))}")
        self.assertEqual(n("net-down"),342336293)
        self.assertEqual(n("b-direct"),0)
        self.assertEqual(n("b-tgr"),342336293)
        self.assertEqual(n("net-initial-copy")-n("b-direct")-n("b-tgr"),n("net-b"))
        self.assertEqual(n("pa-annual"),2019472579)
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

    def test_ledger_rounding_and_summary(self):
        page=self.browser.new_page(viewport={"width":1366,"height":850})
        page.set_content(PAGE)
        def value(id):
            return int("".join(c for c in page.locator("#"+id).inner_text() if c.isdigit()) or "0")
        def adjustment(id):
            s=page.locator("#"+id).inner_text()
            return (-1 if s.startswith("−") else 1)*value(id) if page.locator("#"+id).is_visible() else 0
        page.locator("summary").first.click()
        for tariff in ("1.23","0.37","1.99"):
            page.locator("#pc-tarifa").fill(tariff)
            for coverage in (0,17,63,100):
                page.locator("#pc-beneficio").evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))}",coverage)
                page.locator("#pc-tgr").evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))}",100-coverage)
                self.assertEqual(value("base-a")-value("a-direct")-value("a-tgr")+adjustment("a-round"),value("pa-annual"))
                self.assertEqual(value("net-initial-copy")-value("b-direct")-value("b-tgr")+adjustment("b-round"),value("net-b"))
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
