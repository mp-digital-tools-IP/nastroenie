"""Rebuild the mobile HTML and the six-page A4 note from the apartment album.

Requires Python, Pillow and pypdfium2. For PDF output supply a recent Chromium
or Edge executable with --browser, or make it available via BIM_CHROME/PATH.
With --html-only the note can instead be printed from any modern browser.
"""
import argparse
from base64 import b64encode
from decimal import Decimal
from html import escape
from io import BytesIO
import math
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from urllib.parse import quote, urljoin

from PIL import Image
import pypdfium2 as pdfium


HERE = Path(__file__).resolve().parent
ALBUM = "https://github.com/mp-digital-tools-IP/nastroenie/releases/download/drawings-2024/nastroenie-album-2024.pdf"
SITE = "../../"
PDF_NAME = "Расчёт проёма.pdf"
GUIDE = "Порядок ремонта.html"
FIELD = "Проём лестницы — лист обмера.pdf"
SP20 = "https://protect.gost.ru/sp/details/bac9e1fe-45f1-401b-8e32-949f4ee27821"
FCS = "https://api.faufcc.ru/api/assets/263487d9-3f16-4346-a192-aa66ea6a32a5/download"
GOST = "https://protect.gost.ru/gost/details/150801aa-be38-4abc-98d6-6f0d0aadb977"
RC = "https://protect.gost.ru/sp/details/8b67e228-0c9f-4a62-b562-964b3a58c667"
STEEL = "https://protect.gost.ru/sp/details/43076552-945c-4733-81c2-cfbe454e1d6d"
COMPOSITE = "https://protect.gost.ru/sp/details/d0f79831-de9f-4cab-a85e-de115b87cf43"
EXPERT12 = "https://cdn.fsk.ru/documents/a7d56a320f88c474be0d5b29c3fb2627.pdf"
EXPERT34 = "https://cdn.fsk.ru/documents/7c2dc4bcad10a4eb2d3402c4374514fa.pdf"
INPUT12 = "https://cdn.fsk.ru/documents/b63cfd80199913ef254ddc430aee93e1.pdf"
INPUT34 = "https://cdn.fsk.ru/documents/39b68add1cecc6dc627e56ef2f45e241.pdf"
D = Decimal


def ru(value, digits):
    return f"{value:.{digits}f}".replace(".", ",")


def link(label, url, local=None):
    attr = f' data-offline="{escape(local, quote=True)}"' if local else ""
    return f'<a href="{escape(url, quote=True)}"{attr}>{escape(label)}</a>'


def drawing(page, local_album):
    return link(f"PDF {page}", f"{ALBUM}#page={page}", f"../../{quote(local_album)}#page={page}")


def crop_image(doc, page_number, frac, pixel_width):
    page = doc[page_number - 1]
    bitmap = page.render(scale=3)
    original = bitmap.to_pil().convert("RGB")
    bitmap.close()
    page.close()
    coords = tuple(round(v * (original.width if i % 2 == 0 else original.height)) for i, v in enumerate(frac))
    img = original.crop(coords)
    img.thumbnail((pixel_width, pixel_width * 2), Image.Resampling.LANCZOS)
    target = BytesIO()
    img.save(target, "WEBP", quality=93, method=5)
    return "data:image/webp;base64," + b64encode(target.getvalue()).decode()


def figure(url, alt, label, content):
    return f'<figure><img src="{url}" alt="{escape(alt)}"><figcaption><b>{label}</b> {content}</figcaption></figure>'


def table(heads, values):
    header = "".join(f'<th scope="col">{s}</th>' for s in heads)
    body = "".join("<tr>" + "".join(f'<td data-label="{escape(heads[i], quote=True)}">{v}</td>' for i, v in enumerate(row)) + "</tr>" for row in values)
    return f'<table><thead><tr>{header}</tr></thead><tbody>{body}</tbody></table>'


def note(title, text):
    return f'<div class="note"><strong>{title}</strong><p>{text}</p></div>'


def chapter(num, anchor, title, lead, body):
    title_element = "h1" if num == 1 else "h2"
    return f'''<section id="{anchor}" class="sheet"><header><span>ЖК «Настроение» · лестничный проём</span><span>{num} / 6</span></header>
<{title_element}>{title}</{title_element}><p class="lead">{lead}</p>{body}</section>'''


def content(doc, album_name):
    pic_cut = crop_image(doc, 13, (.370,.289,.491,.492), 500)
    pic_tread = crop_image(doc, 8, (.475,.316,.764,.580), 660)
    pic_grid = crop_image(doc, 13, (.161,.267,.236,.361), 370)
    pic_floor = crop_image(doc, 29, (.512,.083,.948,.306), 780)
    drawing_link = lambda n: drawing(n, album_name)
    field_link = link("Лист полевого замера", SITE + "Передача/" + quote(FIELD), "../../03 Модель ремонта/Передача/" + quote(FIELD))
    owner_link = link("Порядок ремонта", SITE + "guide/", "../" + quote(GUIDE))
    calc_link = link("Расчёт по своим данным", SITE + "guide/opening/calculator.html", "calculator.html")
    building_link = link("Документы по дому", SITE + "guide/opening/building.html", "building.html")
    w, length = D("1.060"), D("1.990")
    area = w * length
    diag = math.hypot(w, length)
    q = D("1.5")
    m, c = D("14.75"), D("15.23")
    s1 = chapter(1,"drawing","Что известно о проёме",
        "По сообщению собственника, проём в монолите уже выполнен, перекрытие второго уровня добавлено, лестница ещё не установлена. Для решения об усилении нужны данные о фактически сохранённых стержнях, опорах и присоединении достройки.",
        '<div class="stats">'+
        f'<div><b>1060 × 1990</b><span>мм · вырез на плане</span></div><div><b>{ru(area,4)}</b><span>м² · площадь прямоугольника</span></div><div><b>{ru(2*(w+length),2)}</b><span>м · геометрический периметр</span></div></div>'+
        '<div class="figures">'+
        figure(pic_cut,"Красный прямоугольник с размерами 1060 и 1990 мм", drawing_link(13)+".", "Красный прямоугольник с диагоналями у правой стены. Его расчётная геометрическая диагональ для сверки при обмере — "+ru(diag,3)+" м.")+
        figure(pic_tread,"Отдельный план лестницы и вид спереди с размером 2880 мм", drawing_link(8)+".", "Нижнее пятно лестницы 2870 × 1780 мм. На виде спереди перепад 2880 мм. Рабочие опоры, размеры выреза и свободный просвет проверяют отдельно.")+'</div>'+
        '<h3>Как прочитать лист 13</h3>'+
        '<div class="mini"><img src="'+pic_grid+'" alt="Другая зона листа 13 с чёрными размерами 845 и 100 мм"><p>Синие и жёлтые линии идут в двух направлениях по части плана. Около них показаны красные условные знаки. На листе нет расшифровки цветов, марок балок и профилей. Чёрные размеры 845 и 100 мм относятся к другой зоне слева. Назначать по ним сечение металла или глубину анкера нельзя.</p></div>'+
        '<p>В штампе лист 13 из 118, стадия РП, масштаб 1:55, название «План металлоконструкций». Указаны Чеботарь К. и Цымбал Д.Д. Примечание связывает схему с подрядной организацией. В ведомости чертежей отдельный расчётный комплект не указан. '+drawing_link(2)+', '+drawing_link(3)+'.</p>'+
        '<p>Разрезы на '+drawing_link(10)+' относятся к стенам, на '+drawing_link(34)+' — к потолку. Рабочих сечений перекрытия и обрамления проёма, марки стали, арматуры и схемы анкеров на этих листах нет.</p>'+
        note("До заключения","Оставьте кромки и доступные узлы открытыми для осмотра. Организуйте защиту от падения и исключите складирование у проёма. Режим эксплуатации и необходимость временных мер определяет обследующая организация."))

    basis = chapter(2,"building-structure","Что известно о конструкциях дома",
        "Адрес в альбоме — Красная Сосна, дом 3. Мосгосстройнадзор ввёл этот дом 5 июля 2021 года. Участку 1, корпусам 1 и 2, соответствует положительное заключение ООО «Экспертно-аналитический центр в строительстве и энергетике» № 77-2-1-2-0043-18 от 07.06.2018. Во вводе указан фактический материал перекрытий — монолитный железобетон. "+
        link("Ввод дома 3, с. 1",INPUT12+"#page=1")+" · "+link("с. 3",INPUT12+"#page=3")+".",
        table(["Что проверено","Проектные характеристики исходного дома"],[
            ("Верхние квартиры","Проект предусматривал антресоли верхних этажей. От пола последнего этажа до пола антресоли 3,00 м, до пола технического чердака 6,00 м. Разность с 2880 мм лестницы из интерьерного альбома требует приведения к единым отметкам. "+link("Экспертиза 1-й очереди, с. 16",EXPERT12+"#page=16")+" · "+link("с. 23",EXPERT12+"#page=23")+"."),
            ("Опоры и плиты","Надземная часть имеет стеновую схему. Перекрытия опираются на внутренние стены, пилоны и стены лестнично-лифтовых узлов. Для перечисленных вертикальных конструкций указано 200 мм. Плиты типовых этажей — 180 мм, технического и первого этажей и покрытия — 200 мм. Бетон В25, W4, F100. "+link("Схема, с. 20",EXPERT12+"#page=20")+" · "+link("толщины, с. 21",EXPERT12+"#page=21")+"."),
            ("Армирование","В общих материалах указаны А500С периодического профиля и гладкая А240. Ориентир армирования плит перекрытий и покрытия в проекте 1,0–1,5 %. Раскладки стержней, диаметров, рабочей высоты и обрамления конкретной кромки здесь нет. "+link("Экспертиза, с. 22",EXPERT12+"#page=22")+".")])+
        '<h3>Как сопоставить документы с квартирой</h3><p>Для дома 3 в экспертизе указаны 252 квартиры и две секции в корпусе 1, 525 квартир и пять секций в корпусе 2. Во вводе указаны 777 квартир. Распределения почтовых номеров по секциям в двух заключениях и разрешениях нет. Зато во вводе назван технический план здания от <b>15.06.2021</b>, кадастровый инженер С. М. Бойко, аттестат 77-13-195. По техплану и плану помещения можно связать квартиру с секцией и осями. '+
        link("Состав корпусов, с. 4",EXPERT12+"#page=4")+' · '+link("Технический план, с. 5",INPUT12+"#page=5")+'.</p>'+
        '<p><b>Дом 3А</b> относится к участку 2. Заключение № 77-2-1-2-0044-18 также датировано 07.06.2018. Корпус 3 — 22 этажа, корпус 4 — секции высотой 8, 12, 17 и 22 этажа. Сведения об антресолях и типовых надземных плитах совпадают. Число 692 в разрешении дома 3А означает общее количество квартир этого дома. '+link("Ввод дома 3А, с. 1",INPUT34+"#page=1")+' · '+link("с. 3",INPUT34+"#page=3")+' · '+link("Экспертиза 2-й очереди, с. 1",EXPERT34+"#page=1")+' · '+link("с. 16",EXPERT34+"#page=16")+' · '+link("с. 21",EXPERT34+"#page=21")+'.</p>'+
        note("Что по-прежнему требует проверки","Проект дома подтверждает исходные антресоли, но не контур конкретной квартиры и последующее расширение. Толщина её первоначальной антресоли возле выреза отдельно не названа. Значения 180 и 200 мм не использованы в расчёте местной плиты или усиления. Нужны привязанный к осям план армирования, данные по достройке и обследование кромки.")+
        '<p class="source">Генеральный проектировщик участка 1 — ООО АБ «Новый проект». Раздел 4 и его исходную пространственную модель в SCAD Office 21 запрашивают по адресу и заключению № 77-2-1-2-0043-18. Начало первого шифра различается на страницах 2 и 11. '+link("Титул",EXPERT12+"#page=1")+' · '+link("Проектировщик",EXPERT12+"#page=2")+' · '+link("Состав документации",EXPERT12+"#page=11")+' · '+link("Метод расчёта",EXPERT12+"#page=19")+' · '+building_link+'.</p>')

    s2 = chapter(3,"actions","Нагрузка на жилые комнаты",
        "Эти силы относятся к площади пола конкретных спален. Они показывают один вид воздействия, который конструктор включит в расчёт перекрытия.",
        '<div class="formula"><b>Qₙ = qₙ × A</b><span>qₙ = 1,5 кПа = 1,5 кН/м² · A в м² · Qₙ в кН</span></div>'+
        '<p>Минимальное нормативное значение равномерной кратковременной нагрузки для квартир дано в таблице 8.3, поз. 1 СП 20.13330.2016. Принято полное равномерное загружение указанной площади, без понижения и коэффициентов расчётного сочетания. Площади взяты из экспликации верхнего уровня. '+drawing_link(9)+'. '+link("Таблица ФАУ «ФЦС»", FCS+"#page=11")+'.</p>'+
        table(["Участок второго этажа","Площадь, м²","Действие на этот участок, кН"],[
            ("№ 10. Мастер-спальня",ru(m,2),"1,5 × "+ru(m,2)+" = <b>"+ru(m*q,3)+"</b>"),
            ("№ 14. Детская спальня",ru(c,2),"1,5 × "+ru(c,2)+" = <b>"+ru(c*q,3)+"</b>"),
            ("Две спальни вместе",ru(m+c,2),"<b>"+ru((m+c)*q,3)+"</b> при одновременном загружении")])+
        '<p>У спален могут быть разные балки и опоры. Чтобы получить усилие на одной опоре или у кромки, нужны пролёты, связи и фактическая схема опирания. Вес полов, перегородок, перекрытия и лестницы в таблицу не входит.</p>'+
        note("Что происходит в самом проёме","На пустоту эксплуатационную нагрузку пола не прикладывают. Для сравнения — над сплошным жилым участком такого же размера было бы 1,5 × "+ru(area,4)+" = "+ru(q*area,4)+" кН. Эта цифра не входит в таблицу и не определяет разгрузку сохранившейся конструкции.")+
        '<h3>Лестница и ограждение</h3>'+
        table(["Отдельная проверка","Норматив и область применения"],[
            ("Марши и площадки","3,0 кПа — строка 12а таблицы 8.3 для лестниц, примыкающих к жилым помещениям. Конструктор задаёт реальные загружаемые проекции маршей и площадок. Габарит 2870 × 1780 мм включает пустые участки."),
            ("Поручень","0,5 кН/м горизонтально для жилых зданий, п. 8.2.6а. Нужны длина реального поручня, направление нагрузки, высота и фактические узлы крепления."),
            ("Местное воздействие","1,5 кН вертикально для перекрытий и лестниц при условиях п. 8.3.1 и 8.3.4а. Нагрузку прикладывают в неблагоприятном месте. Расчётные сочетания и реакции назначает конструктор.")])+
        '<p class="source">'+link("Лестницы в таблице 8.3",FCS+"#page=12")+' · '+link("Поручни и местная нагрузка",FCS+"#page=14")+' · '+link("Статус и изменения СП 20",SP20)+' · '+calc_link+'.</p>')

    s3 = chapter(4,"layers","Вес отделки и достройки",
        "На странице 29 альбома даны четыре схемы полов. В штампе это лист 28. Автор назвал решения условными. Расчётную толщину несущей плиты, плотность стяжки и вес стального перекрытия из этих разрезов определить нельзя.",
        table(["Зона","Слои над основанием снизу вверх"],[
            ("С виниловым ламинатом","Стяжка, клей, фанера, клей, виниловый ламинат."),
            ("Лоджия","Гидроизоляция, теплоизоляция, стяжка, клей, виниловый ламинат."),
            ("Санузел и сауна","Две отдельные схемы с одинаково названными слоями. Гидроизоляция, стяжка, клей, керамогранит. На планах отдельно упомянуты съёмные деревянные решётки для сауны.")])+
        '<div class="mini floor"><img src="'+pic_floor+'" alt="Фрагмент условного разреза для лоджии, PDF 29"><p>На всех четырёх схемах основание подписано как Ж/б плита. Состав выполненной достройки устанавливают по вскрытой или документированной конструкции. Положение зон покрытий — '+drawing_link(27)+' и '+drawing_link(28)+'. Слои — '+drawing_link(29)+'.</p></div>'+
        '<h3>Расчёт после обмера</h3><div class="formula"><b>m = Σ(ρᵢ × tᵢ / 1000) + Σμⱼ</b><span>кг/м² · поверхностная масса отделки</span><b>gₙ = 0,00981 × m</b><span>кН/м² · нормативный вес отделки на единицу площади</span></div>'+
        '<p>ρᵢ — плотность слоя в кг/м³, tᵢ — измеренная толщина в мм. μⱼ — масса изделия в кг/м² по паспорту. Каждый слой учитывают один раз. Для нанесённых составов используют массу материала в установленном состоянии. При переменной толщине делят пол на зоны. Полный вес отделки равен сумме gₙ × A по этим зонам.</p>'+
        '<h3>Какая площадь действительно добавлена</h3><p>Совместите обмерные контуры пола верхнего уровня до и после работ по общим неподвижным осям. Площадь достройки — часть нового контура вне старого. Площадь утраченного пола — часть старого контура вне нового. Прежние пустоты, лоджию и проём учитывают по отдельности. Разность 124,90 и 88 м² относится к разным ведомостям площадей. По ней объём бетона не определяют.</p>'+
        '<p>Только для однородной сплошной плиты постоянной толщины t в метрах объём прямоугольного выреза составил бы <b>V = 2,1094 × t</b> м³. Масса равна V × ρ. Фактический результат требует обмера и определения состава. Для стали определяют массу элементов по длине и погонной массе каждого профиля, затем переводят её в вес. '+link("СП 20, пункт 7.1",FCS+"#page=7")+'.</p>'+
        '<p>К списку воздействий отдельно приложите ведомость верхних перегородок, массу наполненной ванны и оборудования парной по паспортам, места их опор и предполагаемое складирование во время ремонта. '+calc_link+'.</p>')

    s4 = chapter(5,"path","Как проверить путь нагрузки",
        "Обследование должно охватить старое перекрытие, новый участок, их опоры и конструкции ниже, принимающие реакции. Граница одного помещения не ограничивает расчётную модель.",
        '<h3>Если проём вырезан в монолитной плите</h3><p>Определяют работающие направления плиты, пролёты, непрерывность и реальные опоры. Нагрузка от оставшейся площади проходит через бетон и арматуру к опорам. Вырез перерывает часть стержней и меняет распределение усилий, в том числе в углах. Проверяют изгиб, поперечные силы, трещины и прогибы. При близости колонны или локальной опоры отдельно оценивают продавливание.</p>'+
        '<h3>Если добавленное перекрытие опирается на балки</h3><p>Сначала устанавливают, куда опирается настил или плита. Отсюда определяют грузовые площади балок, затем усилия в балках и реакции на их опорах. Если вырез прерывает элемент, выясняют, чем поддержан его конец и куда идёт нагрузка дальше. Проверяют сечения и устойчивость балок, узлы, сварку, опорные площадки, стену или колонну под нагрузкой.</p>'+
        '<h3>Если металл и бетон работают вместе</h3><p>Совместную работу подтверждают устройством связей, анкеров и шва. При неподтверждённой связи инженер рассматривает обоснованные отдельные схемы и чувствительность к податливости стыка. На границе старого и нового участков проверяют совместимость прогибов и передачу усилий между конструкциями.</p>'+
        '<h3>Реакции от будущей лестницы</h3><p>Изготовитель передаёт схему опор, массу маршей, площадок и ограждения, координаты точек крепления и реакции по сочетаниям. Проверяют нижние и верхние узлы, возможные боковые опоры, горизонтальные и вертикальные составляющие, моменты при эксцентриситете. Реакцию учитывают только в той конструкции, на которую опирается конкретный узел.</p>'+
        note("Как принимается решение","Конструктор сравнивает расчётные усилия с несущей способностью и проверяет пригодность к эксплуатации по дефектам, трещинам и прогибам. В заключении фиксируют допустимый вариант, необходимость и границы усиления, ограничения до выполнения работ и очередность монтажа.")+
        '<p class="source">После обследования применяют правила для подтверждённого материала. '+link("СП 63 · железобетон",RC)+' · '+link("СП 16 · сталь",STEEL)+' · '+link("СП 266 · совместная работа стали и бетона",COMPOSITE)+'.</p>')

    s5 = chapter(6,"survey","Что запросить и что принять",
        "Собственник сообщил, что оригиналов конструктивной документации у него нет. Поиск документов по дому, запрос у подрядчика и инструментальное обследование решают разные части задачи.",
        table(["Кому адресовать","Что нужно получить"],[
            ("УК, застройщик, автор дома","Конструктивный проект именно своего корпуса, секции и этажей. Планы плит и балок с осями и отметками, сечения, армирование в обоих направлениях, класс бетона, опоры и исходные нагрузки. Отдельно запросить исполнительные планы и согласованные изменения."),
            ("Исполнитель достройки и выреза","Документы на выполненный участок. Рабочие чертежи металлоконструкций, узлы опирания и сопряжения, спецификации, акты скрытых работ, фото до заливки и после резки, паспорта материалов. Зафиксировать, кто выполнял работы и когда."),
            ("Обследующая организация","План и разрезы в общих осях. Верхняя и нижняя кромки, обе диагонали, толщина плиты отдельно от отделки, пролёты и опоры. Карта трещин, сколов и прогибов, карта арматуры сверху и снизу в доступных зонах, перечень перерезанных стержней и данные о бетоне."),
            ("Конструктор и изготовитель лестницы","Реальные сечения и ориентация профилей, состояние опор, анкеров и сварных узлов. Окончательная лестница с опорами и реакциями. Способ проверки скрытых зон, места вскрытий и испытаний определяет обследующая организация.")])+
        '<p>Перед запросом сопоставьте адрес, корпус и секцию с актуальной выпиской и документами на квартиру. Опубликованные сведения и вопросы по идентификации дома собраны отдельно. '+building_link+'.</p>'+
        '<h3>Если архивные листы не найдутся</h3><p>Закажите программу обследования для восстановления фактической схемы. Сканирование арматуры, локальные вскрытия с доступных сторон и проверку свойств материалов назначает специалист. Недоступные параметры и их влияние должны остаться в заключении отдельным пунктом. Для привязок используйте '+field_link+'.</p>'+
        '<h3>Результат для собственника</h3><p>Получите подписанное техническое заключение по фактически выполненным работам, обмерные планы, схему конструкций, исходные данные и расчёт по предельным состояниям. При необходимости — проект усиления с узлами и порядком работ, требования к временной защите и перечень исполнительных актов. Затем уточните порядок согласования с документацией на объект. '+owner_link+'.</p>'+
        '<p class="source">Основание обследования — '+link("ГОСТ 31937-2024, Росстандарт",GOST)+' (действует с 01.05.2024, учтена карточка поправки ИУС 9-2025). Для сверки альбома — '+drawing_link(4)+', '+drawing_link(5)+', '+drawing_link(8)+', '+drawing_link(9)+', '+drawing_link(13)+', '+drawing_link(29)+'. На обмерах отмечены 5700 и 2780 мм, на лестничном виде 2880 мм. Эти высоты сняты или заданы до разных поверхностей. Разность значений не даёт толщину несущей плиты.</p>'+
        '<p class="fine">Инженерная записка для подготовки обследования · Проверка опубликованных нормативных документов на 1 декабря 2026 года. СП 20 действует с изменениями № 1–6 по карточке Росстандарта.</p>')
    return [s1,basis,s2,s3,s4,s5]


CSS = """
:root{--ink:#172e32;--teal:#165354;--muted:#465e61;--line:#c8d6d4;--wash:#edf4f1;--bg:#f4f4ed}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:18px}body{margin:0;color:var(--ink);background:var(--bg);font:16px/1.49 "Segoe UI",Arial,sans-serif}
.tools,.sheet{width:min(840px,calc(100% - 32px));margin:19px auto}.tools{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;font-size:14px}.tools a{padding:6px 0}
.sheet{padding:36px 45px 31px;background:#fff;border:1px solid var(--line);border-radius:8px}.sheet header{display:flex;align-items:center;justify-content:space-between;gap:14px;padding-bottom:10px;border-bottom:1px solid var(--line);color:var(--muted);font-size:12px;letter-spacing:.03em}
h1,h2{font:500 clamp(31px,5vw,47px)/1.07 Georgia,"Times New Roman",serif;letter-spacing:-.035em;color:#12383a;margin:22px 0 12px}h3{font-size:19px;line-height:1.24;margin:17px 0 5px}p{margin:7px 0}.lead{font-size:18px;line-height:1.41;margin-bottom:16px}
.stats,.figures{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:14px 0}.stats div{padding:11px 9px;border-top:3px solid #498583;background:var(--wash)}.stats b{font-size:21px;color:var(--teal);display:block}.stats span,.formula span{font-size:13px;color:var(--muted)}
.figures{grid-template-columns:1fr 1.45fr;gap:12px}figure{margin:0;padding:8px 10px 9px;border:1px solid var(--line);border-radius:5px}figure img{height:142px;width:100%;object-fit:contain;display:block;margin:auto}figcaption{font-size:13px;line-height:1.35;color:var(--muted);margin:7px 0 0}.mini{display:flex;gap:13px;align-items:center;margin:8px 0}.mini img{width:95px;height:70px;object-fit:contain;border:1px solid var(--line)}.mini p{margin:0}.mini.floor img{width:39%;height:auto;max-height:105px}a{color:var(--teal);text-underline-offset:.14em}.note,.formula{margin:13px 0;padding:12px 15px;border-left:3px solid #57958b;background:var(--wash)}.note p{margin:2px 0 0}.formula b,.formula span{display:block}.formula b{font-family:Georgia,"Times New Roman",serif;font-size:21px;font-weight:600}.formula span+b{margin-top:5px}table{width:100%;border-collapse:collapse;line-height:1.34;font-size:15px;margin:11px 0}th,td{text-align:left;vertical-align:top;padding:8px 9px;border-top:1px solid var(--line)}th{background:#e5efeb;color:#254d47;font-size:13px}.source,.fine{color:var(--muted);font-size:13px}.fine{margin-top:12px;padding-top:7px;border-top:1px solid var(--line)}
@media(max-width:600px){body{font-size:15px}.sheet,.tools{width:calc(100% - 18px);margin:9px auto}.sheet{padding:18px 14px}.tools{padding:2px 6px;gap:9px;font-size:13px}.sheet header{font-size:10px}.lead{font-size:16px}.stats{grid-template-columns:1fr 1fr}.stats div:last-child{grid-column:1/-1}.stats b{font-size:20px}.figures{grid-template-columns:1fr}figure img{height:164px}.mini.floor{display:block}.mini.floor img{width:100%;height:100px}.mini{align-items:flex-start}.mini img{width:68px;height:60px}table,tbody,tr,td{display:block}thead{display:none}tr{padding:9px 0;border-top:1px solid var(--line)}td{border:0;padding:2px 0}td:before{content:attr(data-label) " · ";color:var(--muted);font-size:12px}.formula b{font-size:19px}}
@page{size:A4 portrait;margin:13mm 16mm 13mm}
@media print{body{background:white;color:#142c2d;font:10.15pt/1.37 "Segoe UI",Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}.tools{display:none}.sheet{width:100%;margin:0;padding:0;border:0;border-radius:0;break-after:page}.sheet:last-child{break-after:auto}.sheet header{font-size:8pt;padding:0 0 2mm}.sheet h1,.sheet h2{font-size:27pt;margin:5mm 0 2.7mm}.sheet h3{margin:4mm 0 1mm;font-size:13pt}.lead{font-size:12pt;line-height:1.34;margin:0 0 3mm}p{margin:1.8mm 0}.stats,.figures{margin:3mm 0;gap:3mm}.stats div{padding:2.5mm 2mm}.stats b{font-size:16pt}.stats span,.formula span{font-size:9pt}.figures{grid-template-columns:1fr 1.4fr}.figures figure{padding:2mm}.figures img{height:32mm}figcaption{font-size:8.7pt;margin-top:1.5mm}.mini{gap:3mm}.mini img{width:21mm;height:15mm}.mini.floor img{width:61mm;height:26mm}.note,.formula{margin:3.3mm 0;padding:2.8mm 3.2mm}.formula b{font-size:15pt}table{font-size:9.75pt;margin:2.5mm 0}th{font-size:8.8pt}td,th{padding:2mm 2.15mm}th:first-child{width:26%}.source,.fine{font-size:8.6pt;line-height:1.34}.fine{margin-top:3mm;padding-top:2mm}a{color:#165354}tr,figure,.note,.formula{break-inside:avoid}}
"""


def browser_executable(selected):
    candidates = [selected, os.environ.get("BIM_CHROME")]
    candidates += [shutil.which(name) for name in ("chromium", "chrome", "google-chrome", "msedge")]
    for folder in ("PROGRAMFILES", "PROGRAMFILES(X86)"):
        root = os.environ.get(folder)
        if root:
            candidates.extend((Path(root)/"Google/Chrome/Application/chrome.exe",Path(root)/"Microsoft/Edge/Application/msedge.exe"))
    return next((str(c) for c in candidates if c and Path(c).is_file()),None)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--album", type=Path, help="118-page source album")
    parser.add_argument("--out", type=Path, default=HERE)
    parser.add_argument("--browser", type=Path)
    parser.add_argument("--html-only",action="store_true")
    args = parser.parse_args()
    album = args.album or next(HERE.parents[1].glob("РД*.pdf"))
    args.out.mkdir(parents=True,exist_ok=True)
    doc = pdfium.PdfDocument(album)
    try:
        if len(doc) != 118:
            raise ValueError("Expected the 118-page apartment design album")
        pages = content(doc, album.name)
    finally:
        doc.close()
    nav = link("Порядок ремонта",SITE+"guide/","../"+quote(GUIDE)) + link("Скачать записку в PDF",quote(PDF_NAME))
    nav += link("Калькулятор",SITE+"guide/opening/calculator.html","calculator.html")
    nav += link("Документы по дому",SITE+"guide/opening/building.html","building.html")
    # Keep absolute published links in the PDF, while making source links useful offline.
    js = """document.addEventListener('click',e=>{
 const a=e.target.closest('a[data-offline]');
 if(!a||location.protocol!=='file:'||e.ctrlKey||e.metaKey||e.shiftKey)return;
 let dest=a.dataset.offline;
 if(decodeURIComponent(location.pathname).split('/').includes('opening')){
  if(a.href.includes('/releases/download/'))return;
  if(a.getAttribute('href')==='../../guide/')dest='../index.html';
  if(a.getAttribute('href').startsWith('../../Передача/'))dest=a.getAttribute('href');
 }
 e.preventDefault();location.href=dest;
})"""
    out = args.out / "index.html"
    out.write_text('<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><title>Расчёт проёма · ЖК «Настроение»</title><style>'+CSS+'</style></head><body><nav class="tools">'+nav+'</nav><main>'+''.join(pages)+'</main><script>'+js+'</script></body></html>',encoding="utf-8")
    if args.html_only:
        print(out)
        return
    browser = browser_executable(args.browser)
    if not browser:
        raise SystemExit("HTML ready. Specify a Chromium/Edge executable using --browser for PDF export.")
    target = (args.out/PDF_NAME).resolve()
    with tempfile.TemporaryDirectory(prefix="opening-note-") as tmp:
        print_page = out
        if site := os.environ.get("NASTROENIE_SITE_URL"):
            base = escape(urljoin(site, "guide/opening/"), quote=True)
            print_page = Path(tmp) / "print.html"
            print_page.write_text(out.read_text("utf-8").replace("<head>", f'<head><base href="{base}">', 1), encoding="utf-8")
        subprocess.run([browser,"--headless","--disable-gpu","--no-sandbox","--no-pdf-header-footer",
                        "--disable-extensions","--disable-background-networking","--user-data-dir="+str(Path(tmp)/"profile"),
                        "--print-to-pdf="+str(target),print_page.resolve().as_uri()],cwd=tmp,check=True,timeout=90)
    print(target)


if __name__ == "__main__":
    main()
