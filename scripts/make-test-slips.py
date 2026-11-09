"""สร้างรูปสลิปทดสอบ (แต่งขึ้นเอง ไม่ใช่สลิปจริง) ขนาดเท่าภาพหน้าจอมือถือ หลายรูปแบบ
ใช้วัดความแม่นของการอ่านยอดเงิน: python scripts/make-test-slips.py
ผลลัพธ์: e2e/fixtures/slips/*.jpg และ e2e/fixtures/slips/expected.json
"""
import json
import os
import random

from PIL import Image, ImageDraw, ImageFont

OUT = 'e2e/fixtures/slips'
os.makedirs(OUT, exist_ok=True)
FONTS = 'C:/Windows/Fonts/'


def font(size, bold=False, family='tahoma'):
    names = {
        'tahoma': ('tahoma.ttf', 'tahomabd.ttf'),
        'leelawadee': ('LeelawUI.ttf', 'LeelaUIb.ttf'),
    }[family]
    path = FONTS + names[1 if bold else 0]
    if not os.path.exists(path):
        path = FONTS + ('tahomabd.ttf' if bold else 'tahoma.ttf')
    return ImageFont.truetype(path, size)


def money(v):
    return f'{v:,.2f}'


SLIPS = [
    # (ชื่อไฟล์, ยอด, ผู้รับ, รูปแบบ)
    ('a-promptpay', 50.00, 'ร้านข้าวมันไก่ป้าแดง', 'green'),
    ('b-rent', 3500.00, 'หอพักสุขใจ', 'purple'),
    ('c-shop', 1249.50, 'บจก. ช้อปดี ออนไลน์', 'blue'),
    ('d-small', 89.00, 'ร้านสะดวกซื้อ', 'green'),
    ('e-big', 12000.00, 'นาย สมชาย ใจดี', 'navy'),
    ('f-cents', 7.25, 'ร้านน้ำปั่นหน้าตึก', 'purple'),
    ('g-english', 680.00, 'WASHING MACHINE CO', 'english'),
    ('h-amount-first', 245.75, 'ร้านยาเภสัชกร', 'blue'),
]

COLORS = {'green': (19, 140, 70), 'purple': (78, 42, 132), 'blue': (17, 92, 180), 'navy': (20, 40, 90), 'english': (0, 120, 110)}


def draw_slip(name, amount, to, style, rnd):
    W, H = 1080, 2160
    im = Image.new('RGB', (W, H), (246, 247, 249))
    d = ImageDraw.Draw(im)
    fam = 'leelawadee' if style in ('green', 'navy') else 'tahoma'
    head = COLORS[style]
    d.rectangle((0, 0, W, 300), fill=head)
    d.text((70, 110), 'Mobile Banking' if style == 'english' else 'แอปธนาคารสมมุติ', font=font(56, True, fam), fill='white')
    # การ์ดสลิป
    d.rounded_rectangle((50, 360, W - 50, 1900), radius=36, fill='white')
    y = 420
    ok = 'Transfer successful' if style == 'english' else rnd.choice(['โอนเงินสำเร็จ', 'รายการสำเร็จ', 'ทำรายการสำเร็จ'])
    d.text((110, y), ok, font=font(60, True, fam), fill=(25, 135, 60)); y += 110
    date = '05 Nov 2026 21:30' if style == 'english' else rnd.choice(['9 พ.ย. 69 12:10 น.', '09 พ.ย. 2569 - 12:10', '9 พ.ย. 69, 12:10'])
    d.text((110, y), date, font=font(42, False, fam), fill=(110, 110, 110)); y += 100
    d.line((110, y, W - 110, y), fill=(225, 225, 225), width=3); y += 50

    def label(t):
        nonlocal y
        d.text((110, y), t, font=font(40, False, fam), fill=(120, 120, 120)); y += 62

    def value(t, size=50, bold=True):
        nonlocal y
        d.text((110, y), t, font=font(size, bold, fam), fill=(30, 30, 30)); y += size + 40

    amount_text = money(amount)
    if style == 'blue':
        # รูปแบบที่ยอดอยู่บรรทัดเดียวกับคำว่าจำนวน และมีค่าธรรมเนียมก่อน
        d.text((110, y), 'จำนวน:', font=font(46, False, fam), fill=(120, 120, 120))
        d.text((W - 110, y), f'{amount_text} บาท', font=font(64, True, fam), fill=(20, 20, 20), anchor='ra'); y += 130
        d.text((110, y), 'ค่าธรรมเนียม:', font=font(40, False, fam), fill=(120, 120, 120))
        d.text((W - 110, y), '0.00 บาท', font=font(40, False, fam), fill=(80, 80, 80), anchor='ra'); y += 110
    label('From' if style == 'english' else 'จาก')
    value('MR. KORN' if style == 'english' else 'นาย ก. ใจเย็น')
    value('xxx-x-x1234-x', 40, False)
    label('To' if style == 'english' else rnd.choice(['ไปยัง', 'ถึง', 'ผู้รับ']))
    value(to)
    value(rnd.choice(['พร้อมเพย์ xxx-xxx-5678', 'xxx-x-x9876-x', '0xx-xxx-4321']), 40, False)
    d.line((110, y, W - 110, y), fill=(225, 225, 225), width=3); y += 50
    if style != 'blue':
        label('Amount' if style == 'english' else 'จำนวนเงิน')
        value(f'{amount_text} THB' if style == 'english' else f'{amount_text} บาท', 76)
        label('Fee' if style == 'english' else 'ค่าธรรมเนียม')
        value('0.00 THB' if style == 'english' else '0.00 บาท', 42, False)
    if style in ('navy', 'purple'):
        label('ยอดเงินคงเหลือ')
        value(money(rnd.randint(2000, 90000) + 0.37), 40, False)
    label('Transaction ID' if style == 'english' else rnd.choice(['เลขที่รายการ', 'รหัสอ้างอิง']))
    value(f'{rnd.randint(10**14, 10**15 - 1)}APP{rnd.randint(1000, 9999)}', 40, False)
    # QR สมมุติ (กล่องลายตาราง) ไม่ใช่ QR จริง
    qx, qy = W - 330, 1580
    for i in range(10):
        for j in range(10):
            if rnd.random() < 0.5:
                d.rectangle((qx + i * 22, qy + j * 22, qx + i * 22 + 20, qy + j * 22 + 20), fill='black')
    return im


def as_tall_screenshot(im):
    # จอมือถือ 1080x2400 ที่ตัวหนังสือเล็กลง (ย่อการ์ดแล้ววางบนพื้นหลัง)
    bg = Image.new('RGB', (1080, 2400), (236, 240, 245))
    small = im.resize((int(im.width * 0.78), int(im.height * 0.78)), Image.LANCZOS)
    bg.paste(small, ((1080 - small.width) // 2, 140))
    return bg


def as_photo(im, rnd):
    # ถ่ายจากจออีกเครื่อง: เอียง เบลอ มีนอยส์ แสงไม่เท่ากัน
    from PIL import ImageFilter, ImageEnhance
    ph = im.rotate(rnd.uniform(-4, 4), expand=True, fillcolor=(60, 55, 50), resample=Image.BICUBIC)
    ph = ph.resize((int(ph.width * 0.7), int(ph.height * 0.7)), Image.LANCZOS)
    ph = ph.filter(ImageFilter.GaussianBlur(1.1))
    ph = ImageEnhance.Brightness(ph).enhance(0.85)
    px = ph.load()
    for _ in range(ph.width * ph.height // 25):
        x, y = rnd.randrange(ph.width), rnd.randrange(ph.height)
        v = rnd.randint(-40, 40)
        r, g, b = px[x, y]
        px[x, y] = (max(0, min(255, r + v)), max(0, min(255, g + v)), max(0, min(255, b + v)))
    # แสงไล่ระดับ
    grad = Image.linear_gradient('L').resize(ph.size).point(lambda t: 255 - t // 4)
    dark = Image.new('RGB', ph.size, (0, 0, 0))
    return Image.composite(ph, dark, grad)


def draw_kbank_make(amount, sender, to_lines, rnd):
    # จำลองหน้าตาสลิปแบบ "make by KBank": ไม่มีคำว่า ไปยัง/ถึง ชื่อผู้รับขึ้นสองบรรทัด มีรหัสร้านค้า/รหัสธุรกรรม
    W, H = 902, 1085
    im = Image.linear_gradient('L').rotate(90).resize((W, H))
    top = Image.new('RGB', (W, H), (185, 210, 245))
    bot = Image.new('RGB', (W, H), (235, 246, 250))
    im = Image.composite(bot, top, im)
    d = ImageDraw.Draw(im)
    f = lambda sz, b=False: font(sz, b, 'leelawadee')
    d.text((40, 70), 'ชำระเงินสำเร็จ', font=f(44, True), fill=(40, 52, 70))
    d.text((40, 130), '06 พ.ย. 2569 13:50', font=f(28), fill=(120, 130, 145))
    d.text((640, 60), 'make', font=f(64, True), fill=(30, 80, 110))
    d.ellipse((40, 250, 120, 330), fill='white', outline=(200, 40, 40), width=5)
    d.text((140, 250), sender, font=f(36, True), fill=(40, 52, 70))
    d.text((140, 305), 'xxx-x-x1994-x', font=f(26), fill=(130, 140, 155))
    d.text((60, 370), '↓', font=f(40), fill=(120, 130, 145))
    d.ellipse((40, 440, 120, 520), fill=(190, 195, 205))
    y = 415
    for line in to_lines:
        d.text((140, y), line, font=f(36, True), fill=(40, 52, 70)); y += 55
    d.text((140, y + 5), 'xxx-x-xxxxxx3150-x', font=f(26), fill=(130, 140, 155))
    d.text((40, 640), 'จำนวน', font=f(28), fill=(130, 140, 155))
    d.text((40, 690), f'{amount:,.2f}', font=f(56, True), fill=(40, 52, 70))
    w = d.textlength(f'{amount:,.2f}', font=f(56, True))
    d.text((40 + w + 12, 712), 'บาท', font=f(26, True), fill=(40, 52, 70))
    d.text((40, 795), 'ค่าธรรมเนียม', font=f(28), fill=(130, 140, 155))
    d.text((40, 838), '0.00 บาท', font=f(28, True), fill=(40, 52, 70))
    d.rectangle((662, 640, 860, 860), fill='white')
    for i in range(14):
        for j in range(12):
            if rnd.random() < 0.5:
                d.rectangle((680 + i * 12, 655 + j * 12, 690 + i * 12, 665 + j * 12), fill='black')
    d.text((680, 832), 'สแกนเพื่อตรวจสอบ', font=f(20), fill=(40, 52, 70))
    d.text((40, 910), f'เลขที่รายการ: 0463105o9arrtalsMt{rnd.randint(10, 99)}', font=f(28), fill=(130, 140, 155))
    d.text((40, 958), f'รหัสร้านค้า: {rnd.randint(10**14, 10**15 - 1)}', font=f(28), fill=(130, 140, 155))
    d.text((40, 1006), f'รหัสธุรกรรม: EDC{rnd.randint(10**16, 10**17 - 1)}', font=f(28), fill=(130, 140, 155))
    return im


rnd = random.Random(2569)
expected = {}
for name, amount, to, style in SLIPS:
    im = draw_slip(name, amount, to, style, rnd)
    variants = {name: im, name + '-tall': as_tall_screenshot(im), name + '-photo': as_photo(im, rnd)}
    for vn, vim in variants.items():
        vim.save(f'{OUT}/{vn}.jpg', quality=rnd.choice([70, 80, 88]))
        expected[vn] = {'amount': f'{amount:.2f}', 'recipient': to}
KB = [
    ('k-make-711', 555.25, 'สมศักดิ์ มีสุข', ['เซ็นทรัลวัตสัน-411-เอ็น', 'เค พัง'], 'เซ็นทรัลวัตสัน-411-เอ็นเค พัง'),
    ('k-make-coffee', 65.00, 'สมหญิง รักดี', ['ร้านกาแฟดอยช้าง สาขา 12'], 'ร้านกาแฟดอยช้าง สาขา 12'),
    ('k-make-big', 2390.50, 'สมหญิง รักดี', ['บิ๊กซี ซูเปอร์เซ็นเตอร์ สาขา', 'รังสิต'], 'บิ๊กซี ซูเปอร์เซ็นเตอร์ สาขารังสิต'),
]
for name, amount, sender, lines, to in KB:
    im = draw_kbank_make(amount, sender, lines, rnd)
    for vn, vim in {name: im, name + '-photo': as_photo(im, rnd)}.items():
        vim.save(f'{OUT}/{vn}.jpg', quality=85)
        expected[vn] = {'amount': f'{amount:.2f}', 'recipient': to}

with open(f'{OUT}/expected.json', 'w', encoding='utf8') as f:
    json.dump(expected, f, ensure_ascii=False, indent=2)
print('สร้าง', len(expected), 'รูป')
