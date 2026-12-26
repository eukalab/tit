from odoo import models
from odoo.tools import BinaryBytes, file_open

IMG = 'theme_tit/static/src/img/'

# 디자인(03_tit/docs/Shop.dc.html)의 상품. 가격은 부가세 별도 공급가, 0 이면 '가격 문의'
PRODUCTS = [
    # (이름, 공급가, 설명, 태그, 그림)
    ('엑셀라이트 LED 안개등', 150000, '좌우 2개 1세트. 스위치 포함 배선, 사용 설명서, 튜닝인증 홀로그램', None, 'set-box.webp'),
    ('축심보(L형) 브라켓', 10000, 'PCX, 포르자, 헌터커브, MSX, 커브 계열', 'L형', 'bracket-l.webp'),
    ('T형 휀다 브라켓', 35000, 'XMAX, NMAX, TMAX, 에어록스', 'T형', 'bracket-t.webp'),
    ('엔진가드 브라켓', 35000, '네이키드, 엔듀로, 크루저. 프레임 22~34mm', '엔진가드', 'bracket-guard.webp'),
    ('바 브라켓', 0, '핸들바나 봉에 고정하는 방식', None, None),
]
LAMP_PHOTOS = [
    ('안개등 정면', 'lamp-front.webp'),
    ('구성품', 'contents.webp'),
    ('앞바퀴 옆에 장착한 안개등', 'lamp-mounted.webp'),
]


def _image(name):
    with file_open(IMG + name, 'rb') as f:
        return BinaryBytes(f.read())


class ThemeUtils(models.AbstractModel):
    _inherit = 'theme.utils'

    def _theme_tit_post_copy(self, mod):
        """웹사이트에서 이 테마를 고를 때 한 번 실행."""
        website = self.env.website

        self.enable_view('website.header_width_full')
        self.enable_view('website.footer_no_copyright')
        for view in (
            'website.header_text_element',
            'website.header_search_box',
            'website.header_call_to_action',
            'website_sale.search',
            'website_sale.sort',
            'website_sale.products_categories',
            'website_sale.products_attributes',
            'website_sale.carousel_product_indicators_left',
            'website_sale.add_to_wishlist',
            'website_sale.product_add_to_wishlist',
            'website_sale.add_to_compare',
            'website_sale.product_add_to_compare',
            'website_sale.product_comment',
            'website_sale.product_cart_lines',
            'website_sale.reduction_code',
        ):
            self.disable_view(view)
        self.enable_view('website_sale.carousel_product_indicators_bottom')
        self.enable_view('website_sale.product_buy_now')

        website.write({
            'logo': _image('logo.png'),
            'auth_signup_uninvited': 'b2b',  # 승인(초대)받은 거래처만 계정을 가짐
            'prevent_sale': True,            # 공급가 0원 상품은 '가격 문의'
            'prevent_sale_for': 'zero_price',
            'show_line_subtotals_tax_selection': 'tax_excluded',  # 공급가(부가세 별도)로 표시
            'contact_us_link_url': '/#contact',
            'shop_ppr': 2,
            'shop_gap': '20px',
            'shop_page_container': 'fluid',
            'shop_opt_products_design_classes': (
                'o_wsale_products_opt_layout_catalog o_wsale_products_opt_design_cards '
                'o_wsale_products_opt_name_color_regular o_wsale_products_opt_thumb_4_3 '
                'o_wsale_products_opt_has_cta o_wsale_products_opt_has_description '
                'o_wsale_products_opt_actions_inline o_wsale_products_opt_cc1'
            ),
            'product_page_container': 'fluid',
            'product_page_image_layout': 'carousel',
            'product_page_image_width': '50_pc',
            'product_page_image_ratio': '6_5',
            'product_page_image_ratio_mobile': '6_5',
        })

        if website.name == 'My Website':  # 아직 이름을 정하지 않았을 때만
            website.name = '티아이티솔루션'

        homepage = self.env['website.page'].search(
            [('url', '=', '/')] + website.website_domain(),
            order='website_id asc nulls last', limit=1,
        )
        homepage.write({
            'header_visible': True,
            'footer_visible': True,
            'header_overlay': True,
            'website_meta_title': '티아이티솔루션 | 튜닝인증 오토바이 LED 안개등 엑셀라이트',
            'website_meta_description': (
                '합법으로 더 밝게. 튜닝인증 이륜차 LED 안개등 엑셀라이트. '
                '전국 취급 매장과 내 바이크에 맞는 브라켓을 확인하세요.'
            ),
        })

        # Odoo 가 처음에 만들어 두는 메뉴는 테마 메뉴와 겹치므로 지움. 직접 만든 메뉴는 그대로 둠
        website.menu_id.child_id.filtered(
            lambda m: not m.theme_template_id and m.url in ('/', '/shop', '/contactus')
        ).unlink()

        self._tit_create_products(website)

    def _tit_create_products(self, website):
        """쇼핑몰이 비어 있을 때만 디자인의 상품을 넣음."""
        Product = self.env['product.template']
        if Product.search_count([('website_published', '=', True), ('sale_ok', '=', True)], limit=1):
            return
        Tag = self.env['product.tag']
        products = Product
        for sequence, (name, price, description, tag_name, image) in enumerate(PRODUCTS):
            tag = Tag
            if tag_name:
                tag = Tag.search([('name', '=', tag_name)], limit=1) or Tag.create({
                    'name': tag_name, 'visible_to_customers': False,
                })
            products += Product.create({
                'name': name,
                'type': 'consu',
                'list_price': price,
                'description_sale': description,
                'product_tag_ids': [(6, 0, tag.ids)],
                'image_1920': _image(image) if image else False,
                'website_sequence': sequence,
                'website_published': True,
            })
        with file_open('theme_tit/data/lamp_description.html', 'r') as f:
            lamp_description = f.read()
        lamp = products[0]
        lamp.write({
            'website_size_x': 2,
            'accessory_product_ids': [(6, 0, products[1:4].product_variant_id.ids)],
            'website_description': lamp_description,
            'product_template_image_ids': [
                (0, 0, {'name': name, 'image_1920': _image(image), 'sequence': sequence})
                for sequence, (name, image) in enumerate(LAMP_PHOTOS)
            ],
        })
