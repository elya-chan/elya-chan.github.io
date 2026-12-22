/* Данные для сайта. Меняйте поля в кавычках, цены указывайте числами в сомах.
   null означает «[уточнить]». У позиций без фото укажите photo: null.
   Стабильный id нужен для сохранения корзины. Новый товар — новый id.
   Все ссылки на первоисточники указаны относительно профиля @gogol.coffee. */
window.GOGOL = {
  phone: "+996 500 777 511",
  whatsapp: "996500777511",
  instagram: "https://www.instagram.com/gogol.coffee/",
  map: "https://2gis.kg/bishkek/geo/70000001088830047",
  address: "Бишкек, ул. Гоголя, 16/1",
  hours: [
    ["Пн–пт", "09:00–00:00"],
    ["Сб–вс", "11:00–00:00"],
    ["Кухня в будни", "09:00–23:00"]
  ],
  currency: "сом",
  sugar: ["С сахаром", "Без сахара"], // выбор для всех напитков; у позиции можно задать свой choices
  categories: ["Напитки", "Еда", "Десерты"],
  // Акция от 20 мая скрыта, цены по ней убраны. Вернуть: price 599 или 399 и special: true у бургера, клаб-сэндвича и рамена.
  special: {
    label: "Спецпредложение от 20 мая 2026",
    choices: ["Coca-Cola", "Лимонад"],
    source: "p/DYjy7ucpwGJ/"
  },
  menu: [
    {
      id: "peach-tea", category: "Напитки", name: "Персиковый айс ти",
      price: null, size: null, ingredients: null,
      photo: "peach.jpg", alt: "Персиковый айс ти со льдом, долькой фрукта и мятой",
      crop: "peach", source: "p/DWydlfCiZai/"
    },
    {
      id: "burger", category: "Еда", name: "Бургер с картофелем фри",
      price: null, size: null, ingredients: null,
      photo: "burger.jpg", alt: "Бургер с картофелем фри на столе в зале Gogol Coffee",
      crop: "burger", photoSource: "reel/DXbANtdDvae/"
    },
    {
      id: "strawberry-bubble", category: "Напитки", name: "Бабл-ти «Клубника-матча»",
      price: null, size: null, ingredients: null,
      photo: "bubble.jpg", alt: "Бабл-ти с розовыми и зелёными слоями и шариками на дне",
      crop: "bubble", source: "p/DWydlfCiZai/?img_index=2"
    },
    {
      id: "san-sebastian", category: "Десерты", name: "Дубайский Сан-Себастьян",
      price: null, size: null, ingredients: "Чизкейк с фисташковой начинкой и шоколадом",
      photo: "cheesecake.jpg", alt: "Кусочек чизкейка в шоколаде с фисташками",
      source: "reel/DYhaIyYxoZV/"
    },
    {
      id: "carbonara", category: "Еда", name: "Паста карбонара",
      price: null, size: null, ingredients: "Паста, сливочный соус, копчёная говядина",
      photo: "carbonara.jpg", alt: "Карбонара с копчёной говядиной в глубокой тарелке",
      source: "reel/DXHfM55jHf3/"
    },
    {
      id: "strawberry-matcha", category: "Напитки", name: "Айс матча клубника",
      price: null, size: null, ingredients: "Матча и клубника",
      photo: "matcha.jpg", alt: "В стакан с клубничным слоем и льдом наливают матча",
      source: "reel/Db0dk_ygYGI/"
    },
    {
      id: "ice-cream", category: "Десерты", name: "Мороженое",
      price: null, size: null, ingredients: null,
      choices: ["Сливочное", "Шоколадное", "Микс"], choiceLabel: "Вкус",
      description: "Можно добавить топинги. Уточните выбор и стоимость в кофейне.",
      photo: "icecream.jpg", alt: "Мороженое в вафельном рожке на террасе",
      source: "reel/DXg6MMpjARm/"
    },
    {
      id: "raspberry-lychee", category: "Напитки", name: "Лимонад «Малина-личи»",
      price: null, size: null, ingredients: null, description: "Лёгкий лимонад с кислинкой.",
      photo: "drinks.jpg", alt: "Малиновый лимонад с личи и веточкой мяты",
      crop: "lemonade", source: "p/DXtvA6njKH6/"
    },
    {
      id: "chocolate", category: "Напитки", name: "Клубничный шоколад",
      price: null, size: null, ingredients: "Милкшейк с клубникой и шоколадом",
      photo: "drinks.jpg", alt: "Шоколадный милкшейк с клубникой в бокале на ножке",
      crop: "chocolate", source: "p/DXtvA6njKH6/"
    },
    {
      id: "green-smoothie", category: "Напитки", name: "Зелёный смузи",
      price: null, size: null, ingredients: null,
      photo: "smoothie.jpg", alt: "Высокий стакан зелёного смузи на белом столе",
      crop: "smoothie", source: "p/DWydlfCiZai/?img_index=3"
    },
    {
      id: "club", category: "Еда", name: "Клаб-сэндвич",
      price: null, size: null, ingredients: null, photo: null
    },
    {
      id: "oreo", category: "Напитки", name: "Милкшейк бабл-ти с Oreo",
      price: null, size: null, ingredients: "Милкшейк с кусочками печенья Oreo и шариками",
      photo: null, source: "reel/DXbANtdDvae/"
    },
    {
      id: "ramen", category: "Еда", name: "Сливочный рамен",
      price: null, size: null, ingredients: null, photo: null
    }
  ]
};
