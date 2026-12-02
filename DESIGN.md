# Дизайн-система «У полки»

В шапке карточки логотип ведёт на главную выбранного магазина, а «Каталог» и отдел ведут к товарам этого магазина. На телефоне ссылка на отдел стоит рядом с названием. Фото, отцентрированное название и цена образуют один блок. В разделе состава приведены ингредиенты и указанные на маркировке предупреждения об аллергенах. Ниже отдельными строками указаны калорийность, белки, жиры и углеводы. Примерные значения отмечены подписью. На широком экране с мышью или трекпадом состав открыт при загрузке. На телефоне его раскрывает кнопка «Посмотреть состав». Зелёная кнопка открывает окно выбора места встречи, где предварительно выбран отдел товара. Выбранная точка отмечена галочкой и тёмно-красной подписью на плане покупателя и в заявке сотрудника. Экранный диктор сообщает об ожидании и отмене. Ожидающие вызовы расположены выше принятых и закрытых.

На главной три действия в одной колонке с крупными текстовыми подписями. Белая кнопка открывает поиск, красная включает сканер, зелёная вызывает сотрудника. На широком экране справа размещена иллюстрация сумки с продуктами на белом фоне. Сканер показывает кадр с рамкой для штрихкода, а после распознавания выводит цену и полку. При ручном вводе или уходе со вкладки камера останавливается. После неудачного сканирования можно сразу повторить попытку или найти товар по названию. Кнопка вызова на главной открывает тот же диалог вызова, что и карточка товара. На главной предварительно выбран вход. Перед отправкой покупатель может выбрать вход, кассы или отдел и свериться с планом. Кнопка «Отменить» закрывает выбор места без отправки вызова. После отправки зелёная кнопка открывает окно со статусом, местом встречи и действием «Отменить вызов». После отмены окно закрывается и фокус возвращается на зелёную кнопку. Покупатель может отменить вызов, пока сотрудник его не завершил. При принятии вызова системная читалка сообщает статус и выбранное место встречи.

## Цвета

Токены объявлены в `app/globals.css` и общие для всех экранов.

| Токен | Значение | Применение |
| --- | --- | --- |
| `--color-canvas` | `#FDEFF3` | Нежно-розовый фон страницы |
| `--color-surface` | `#FFFAFB` | Светло-розовые карточки и поля |
| `--color-text` | `#261D1B` | Заголовки и основной текст |
| `--color-text-secondary` | `#554843` | Контекст и метаданные |
| `--color-primary` | `#CE2020` | Основные действия, цены, ссылки, сообщения об ошибках, знак «У полки» и слово «магазине» |
| `--color-on-primary` | `#FFFFFF` | Текст основных кнопок |
| `--color-brand-green` | `#00923A` | Зелёный маркер магазина |
| `--color-help-action` | `#006B37` | Кнопка вызова сотрудника |
| `--color-meeting-action` | `#A61021` | Выбранное место встречи |
| `--color-accent-soft` | `#FFE7EE` | Подсветка товара и фона пиктограмм |
| `--color-border` | `#927581` | Граница полей и карточек |
| `--color-focus` | `#184B9B` | Обводка фокуса 4 CSS px |

| Статус | Текст | Фон | Контраст |
| --- | --- | --- | --- |
| Ожидание | `#6C4300` | `#FFF6EA` | 8,04:1 |
| Запрос принят | `#005A28` | `#EAFBDC` | 7,75:1 |
| Ошибка | `#CE2020` | `#FFF0EE` | 4,92:1 |
| Отмена | `#554843` | `#FFFAFB` | 8,49:1 |

Контраст белого текста на красных кнопках составляет 5,45:1. Контраст обводки фокуса с фоном страницы составляет 7,47:1.

## Компоненты

- Системный шрифт с кириллицей. Основной текст набран размером `1.25rem`, состав — `1.375rem`. Межстрочный интервал `1.5`. Текст основной кнопки имеет размер от `1.25rem`. Заголовки растут от `1.75rem` на самых узких экранах до `3.125rem` на широких.
- Общие классы `.button`, `.card` и `.status` задают оформление кнопок, карточек и сообщений. Кнопки, поле поиска и карточки товаров выделены лёгкой тенью. При навигации клавиатурой кнопки и ссылки выделяются синей обводкой. У полей ввода обводка нейтральная. Минимальная область нажатия у кнопок и поля 56 × 56 CSS px. Кнопка вызова занимает всю ширину и имеет высоту от 68 CSS px.
- Карточка товара размечена HTML-заголовками и текстом. Карточка заявки сохраняет один порядок чтения при любой ширине. На узких экранах её содержимое и действие стоят в одной колонке.
- Статус вызова передаётся через `role="status"` в диалоге и после его закрытия. При переходе в каталог или сканер изменения открытого общего вызова передаются через `aria-live`. После закрытия диалога фокус возвращается к кнопке вызова. Настройка уменьшенного движения отключает анимацию диалога.
- При первом открытии главной под шапкой появляется предложение подтвердить город. Из шапки можно открыть окно с поиском и списком популярных городов. После выбора или закрытия фокус возвращается к кнопке города.
- Каталог показывает 50 товаров одного магазина. Товары сгруппированы по семи отделам. Отдел выбирается в раскрываемом списке «Категория», а выбранный отдел виден на кнопке. Строка поиска обновляет выдачу по мере ввода. В списке у товара видны фото, название, цена и вес или объём. Отдел, номер стеллажа и полка доступны через «Найти на полке» в карточке товара. На плане магазина показаны парные ряды с проходами, витрины у стен и овощной отдел у входа. При поиске товара план выделяет подход к стороне А или Б. На схеме стеллажа показаны обе стороны рядом, с разными выкладками и выделенной полкой нужного товара. Рядом дан текстовый ориентир. После сканирования полка показана в сокращённом виде. Сетка занимает от одной до трёх колонок в зависимости от ширины и размера текста. Лист печати сохраняет название, магазин, зону, QR-код и текстовый адрес каждой карточки.
- На главной видео с мультяшной сумкой запускается при входе и повторяется без звука. Сумка дважды плавно приподнимается за цикл в 4,8 секунды. При системной настройке уменьшенного движения виден статичный кадр.
- В мобильной шапке логотип и кнопка города стоят в одной строке, полка расположена ниже. Яблоко, молоко, круассан, варенье и груша плавно подпрыгивают волной, которая повторяется без пауз. При системной настройке уменьшенного движения продукты остаются на полке.
- Карточки и иллюстрация пустого поиска появляются с коротким сдвигом на 7 CSS px. Анимация занимает 220 мс. Системная настройка уменьшенного движения отключает появление, сдвиг при наведении и масштабирование при нажатии.

## Референсы

Красный интерфейса адаптирован для контраста со светлыми фонами. Зелёный маркер магазина взят из брендбука «Пятёрочки». [Брендбук «Пятёрочки»](https://mediahub.x5.ru/back/api/brandbook_media/file/pyaterochka_brandbook_compressed.pdf)

Фото упаковок и примеры цен взяты из официального каталога. При проектировании поиска и сетки использованы материалы о приложении «Пятёрочка Доставка». [Каталог «Пятёрочки»](https://5ka.ru/catalog/) · [Материалы X5 Media](https://dialog.x5.ru/connect/wp-content/uploads/2024/05/X5-media-1.pdf)

Образец для первого предложения подтвердить город и последующего поиска — сценарий DNS. [Сайт DNS](https://www.dns-shop.ru/)

Ясная структура, спокойная подача и простой язык опираются на визуальный подход фонда. [Новый стиль фонда «Выручаем»](https://xn--80adk2ars2a3a.xn--p1ai/news/novyi-stil-fonda)

У Be My Eyes обращение за помощью обозначено отдельным действием. В «У полки» таким действием служит широкая кнопка под составом. [Be My Eyes, экран пользователя](https://support.bemyeyes.com/hc/en-us/articles/360013381878-Be-My-Eyes-from-blind-and-low-vision-users-perspective)

В Lookout чтение пищевой этикетки выделено в отдельный режим. NaviLens даёт покупателю доступ к информации на упаковке, включая состав. По QR-этикетке «У полки» покупатель попадает сразу к нужному товару. [Lookout](https://support.google.com/accessibility/android/answer/9031274) · [NaviLens и RNIB](https://www.rnib.org.uk/living-with-sight-loss/assistive-aids-and-technology/navigation-and-communication/navilens/)

Для слабовидящих и пожилых покупателей важны крупный текст, заметный фокус, простой порядок чтения и возможность увеличить текст до 200%. [Рекомендации W3C для сайтов, которыми пользуются пожилые люди](https://www.w3.org/WAI/older-users/developing/)

## Иллюстрации

Иллюстрации созданы встроенным ImageGen и сохранены в WebP.

**Главная** — `public/grocery-bag-clay.webp`

> Illustration for an accessible grocery store assistant website, hero asset, portrait 4:5 framing. A charming red fabric shopping bag as a little friendly character with two tiny black button eyes and a gentle smile on the front, thick rounded cream handles, with a baguette, bright green lettuce and two apples peeking out. Contemporary editorial 3D clay illustration with rounded hand-modelled shapes and subtle matte texture, polished soft studio shadows. Pastel blush backdrop flat to the edges, clean composition centered with generous breathing room. Red #e52322, leaf green and cream. Appealing to adults as well as children, minimal details. No letters, numbers, logos, glyphs, other characters or interface elements.

Для `public/home-hero.mp4` персонаж отделён от фона в ImageGen. Плавное зацикленное движение с поворотом и изменением тени собрано в FFmpeg с частотой 60 кадров в секунду. Видео и первый кадр в `public/home-hero-poster.webp` используют белый фон.

**Полка в шапке** — пять прозрачных изображений в `public/header-shelf/`. Они подготовлены встроенным ImageGen из `public/header-shelf.webp`. У каждого продукта свой силуэт, а полка нарисована в CSS.

> Edit the attached source illustration into a single transparent sprite sheet for the shelf animation in the same app header. Remove the pink plank. Reproduce the five existing objects closely, in the original left-to-right order: the red apple with green leaf, cream milk carton with pink gabled top, golden croissant, strawberry jam jar with red cap, and green pear with green leaf. Preserve the exact visual identity, warm matte clay surface, proportions, color, nearly front-facing angle, and soft shading of each. The only change to the objects is reconstructing each lower edge naturally where it touched the shelf, so the objects look wholly formed while floating in a hop. Put all five in one horizontal row, with generous transparent gutters between them so they can be individually cropped. Match their original relative sizes, keep all the objects fully inside the canvas with ample margin, keep each object's silhouette clean. True alpha transparency everywhere except the five objects, including the gaps. No shelf, floor, drop shadows outside the objects, text, labels, grid, or extras.

> Create a single wide decorative grocery shelf illustration for the header of the accessible Russian grocery-assistant app У полки. True transparent alpha. Exactly five recognizable little clay grocery objects arranged side by side from left to right on one long, shallow rose-pink clay shelf: a red apple with a green leaf, a cream milk carton with a pink top, a golden croissant, a small strawberry jam jar with a red lid, and a leafy green pear. Warm and friendly hand-modelled 3D clay, subtle matte texture and soft studio lighting, like a contemporary grocery brand. On a straight eye-level view with almost no perspective. Compose all objects and the shelf as a very wide horizontal strip centered vertically on a wide landscape canvas, width to height around 6:1 for the occupied illustration, each object comfortably separated, no cropping. The shelf is a very thin simple pink rounded plank. Silhouettes must be immediately legible even at tiny size. Rich red, cream, soft golden yellow, fresh leaf green, blush pink. No text, lettering, brand labels, barcodes, background, cast shadow beyond the shelf, framing, or UI.

**Пустая выдача** — `public/search-apple.webp`

> A small decorative editorial 3D clay illustration for the no search results state of an accessible grocery shopping helper. One round, leaf-green magnifying glass leaning against a red apple character with two small black eyes and a gentle curious expression, single little leaf above. Soft rounded hand-modelled shapes, subtle matte texture, contemporary grocery brand style in red, leafy green and cream, soft light, clean silhouette. Central compact square arrangement, fully visible objects with generous clear edges. True transparent background. No text, numbers, logos, decorative particles, interface or additional objects.

**Скан не прошёл** — `public/scan-fallback-clay.webp`

> A friendly illustration for a barcode scanner retry screen in a grocery store assistant website, landscape 3:2. A single gentle smiling strawberry-red and cream grocery carton character with tiny eyes above a simple recognizable black barcode, alongside a round mint-green magnifying glass, with four rounded red framing corners. Editorial 3D clay style, very soft hand-shaped curves and subtle matte texture, bright airy soft shadows, high contrast silhouette, pastel butter-cream studio backdrop flush to the edges. Large centered composition, no text, letters, numbers, logos, other characters or interface elements.

**Упаковки на схеме стеллажа** — шесть прозрачных изображений в `public/shelf-stock/`. Свободные ячейки заполняются условными упаковками, а товары с известным размещением показаны фотографиями из каталога.

> Use case: product-mockup. Asset: a single horizontal sprite strip for an illustrated grocery shelf diagram on a Russian grocery-navigation website. On a truly transparent canvas, arrange exactly six isolated, individual grocery packages, evenly spaced across a single row, with wide completely empty gaps and absolutely no overlap. From left to right: sky-blue milk carton, soft ochre flat-bottom paper bag of grain, short sage-green tin can, dark berry-red glass preserve jar with cream lid, slim muted-coral juice carton, ochre-yellow short rectangular cracker box. All rest on a shared invisible baseline. Near head-on camera with a subtle three-dimensional side edge, natural matte paper and glass, simple restrained labels with color blocks only, soft compact self-shadow. Carefully modeled clean silhouettes should remain readable at thumbnail size. Cream, sage, dusty blue, amber and berry palette. Equal clear horizontal cells containing one package each, all packages fully visible, centered vertically around the common baseline. No words, letters, logos, icons, prices, people, shelves, surface, background, ground shadow or watermark.

### Иконки действий

Иконки созданы встроенным ImageGen и сохранены в WebP с прозрачным фоном.

**Найти товар** — `public/icons/action-find.webp`

> Single isolated icon for a grocery shopping helper's large action button, square artwork with true transparent background. Cute editorial 3D clay style with soft rounded shapes and a subtle matte finish, consistent with a contemporary scarlet, cream and leafy-green grocery illustration set. Designed to remain unmistakable at 44 pixels. Bold clear silhouette, strong separation between details, generous but small transparent margins on every side, soft self-shadow only. No tile, platform, backdrop, text, numbers, branding or other objects. One scarlet magnifying glass, large thick round rim framing a pale creamy glass with a tiny simple smiling face and a soft highlight; round grippable short handle pointing down right. No other character.

**Сканировать штрихкод** — `public/icons/action-scan.webp`

> Single isolated icon for a grocery shopping helper's large action button, square artwork with true transparent background. Cute editorial 3D clay style with soft rounded shapes and a subtle matte finish, consistent with a contemporary scarlet, cream and leafy-green grocery illustration set. Designed to remain unmistakable at 44 pixels. Bold clear silhouette, strong separation between details, generous but small transparent margins on every side, soft self-shadow only. No tile, platform, backdrop, text, numbers, branding or other objects. One little cream rectangular carton with a rounded scarlet top, smiling with two tiny black eyes above a big, simple high-contrast black barcode of five thick vertical bars. Tilt slightly but show the barcode clearly face on, keep the barcode the star of the icon. No other object.

**Позвать сотрудника** — `public/icons/action-help.webp`

> Single isolated icon for a grocery shopping helper's large action button, square artwork with true transparent background. Cute editorial 3D clay style with soft rounded shapes and a subtle matte finish, consistent with a contemporary scarlet, cream and leafy-green grocery illustration set. Designed to remain unmistakable at 44 pixels. Bold clear silhouette, strong separation between details, generous but small transparent margins on every side, soft self-shadow only. No tile, platform, backdrop, text, numbers, branding or other objects. One friendly grocery store employee as a smiling clay bust, from head to mid-torso, wearing a dark leafy-green apron over a cream shirt, waving with one visible hand. Simple dark dot eyes, rosy cheeks, composed symmetric proportions, warm tan skin. Keep the character large and open.
