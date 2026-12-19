import fs from "node:fs";
import path from "node:path";

function sqlEscape(val) {
  if (val === null || val === undefined) return "NULL";
  return `'${String(val).replaceAll("'", "''")}'`;
}

function slugify(str) {
  return str
    .toLowerCase()
    .replaceAll("&", " and ")
    .replaceAll("*", "x")
    .replaceAll('"', " in ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const CATEGORIES = [
  {
    id: "cat-chicken-nonveg",
    name: "Chicken & Non-Veg Snacks",
    slug: "chicken-non-veg-snacks",
    fulfilment: "LOCAL_FROZEN",
    description:
      "Frozen chicken momos, nuggets, breast strips, burger patties, popcorn balls, and spring rolls stored at -18°C.",
    imageUrl:
      "https://rais-agencies-rct.github.io/assets/enhanced_insta_photos/01_Frozen_Chicken/itc_crunchy_chicken_nuggets_highres.jpg",
    sortOrder: 1,
  },
  {
    id: "cat-veg-snacks-fries",
    name: "Veg Snacks & Fries",
    slug: "veg-snacks-fries",
    fulfilment: "LOCAL_FROZEN",
    description:
      "Commercial French fries (6mm & 9mm), aloo tikki, paneer pops, veg momos, smiles, and crispy veg patties.",
    imageUrl:
      "https://rais-agencies-rct.github.io/assets/enhanced_insta_photos/02_Veg_Snacks/amul_french_fries_9mm.jpg",
    sortOrder: 2,
  },
  {
    id: "cat-dairy-sweetcorn",
    name: "Dairy Essentials & Sweet Corn",
    slug: "dairy-essentials-sweet-corn",
    fulfilment: "LOCAL_FROZEN",
    description:
      "IQF diced mozzarella cheese, burger cheese slices, malai paneer, fresh dairy cream, butter, and sweet corn.",
    imageUrl:
      "https://rais-agencies-rct.github.io/assets/products/milky_mist_mozzarella_1kg.jpg",
    sortOrder: 3,
  },
  {
    id: "cat-bakery-buns",
    name: "Bakery, Buns & Pizza Bases",
    slug: "bakery-buns-pizza-bases",
    fulfilment: "LOCAL_FROZEN",
    description:
      "Commercial burger buns, par-baked 8-inch & 9-inch pizza bases, and tortilla wraps for local Rayachoty dispatch.",
    imageUrl:
      "https://rais-agencies-rct.github.io/assets/products/fresh2go_tortilla_wrap_8_5.jpg",
    sortOrder: 4,
  },
  {
    id: "cat-food-packaging",
    name: "Food Packaging & Disposables",
    slug: "food-packaging-disposables",
    fulfilment: "NATIONAL_PACKAGING",
    description:
      "Corrugated pizza boxes (8x8, 9x9, 10x10), burger clamshells, chicken buckets, butter paper, dip cups, and tissues.",
    imageUrl:
      "https://rais-agencies-rct.github.io/assets/products/pizza_boxes_8x8_printed_plain.jpg",
    sortOrder: 5,
  },
  {
    id: "cat-sauces-mayo",
    name: "Gourmet Sauces & Mayonnaise",
    slug: "gourmet-sauces-mayonnaise",
    fulfilment: "NATIONAL_PACKAGING",
    description:
      "Commercial mayonnaise, pizza & pasta sauces, ketchups, chilli/soya sauces, panko crumbs, and canned toppings.",
    imageUrl:
      "https://rais-agencies-rct.github.io/assets/products/delmonte_pizza_pasta_hd.jpg",
    sortOrder: 6,
  },
  {
    id: "cat-syrups-crushes",
    name: "Mojito Syrups & Fruit Crushes",
    slug: "mojito-syrups-fruit-crushes",
    fulfilment: "NATIONAL_PACKAGING",
    description:
      "Bar syrups, mocktail concentrates, fruit crushes, and chocolate syrups/dressings for cafes and beverage bars.",
    imageUrl:
      "https://rais-agencies-rct.github.io/assets/products/manama_bar_syrups_shelf.jpg",
    sortOrder: 7,
  },
  {
    id: "cat-spices-seasonings",
    name: "Spices, Seasonings & Breading",
    slug: "spices-seasonings-breading",
    fulfilment: "NATIONAL_PACKAGING",
    description:
      "Cajun breading mixes, marinades, peri-peri sprinklers, oregano, chilli flakes, and pure ground spices.",
    imageUrl:
      "https://rais-agencies-rct.github.io/assets/products/chefs_art_cajun_breading_mix.jpg",
    sortOrder: 8,
  },
];

const BRAND_NORMALIZATION = {
  AMUL: "Amul",
  Amul: "Amul",
  TRIKEN: "TRIKEN",
  "ITC Master Chef": "ITC Master Chef",
  Nutrich: "Nutrich",
  "Chill Fill": "Chill Fill",
  Godrej: "Godrej",
  "Hup Hup": "Hup Hup",
  McCain: "McCain",
  "Milky Mist": "Milky Mist",
  Madhusudan: "Madhusudan",
  Sudarshan: "Sudarshan",
  Varuna: "Varuna",
  "Fresh Agro": "Fresh Agro",
  Nutrilite: "Nutrilite",
  "Bake Fresh": "Bake Fresh",
  Signature: "Signature",
  "Chef's Art": "Chef's Art",
  "Chef's Art / VKL": "Chef's Art / VKL",
  "Del Monte": "Del Monte",
  Foodrite: "Foodrite",
  "Golden Crown": "Golden Crown",
  Habit: "Habit",
  "Habit / Del Monte": "Habit / Del Monte",
  "Mayank Gold": "Mayank Gold",
  "Meal Time": "Meal Time",
  "Meal Time / Foodrite": "Meal Time / Foodrite",
  "Spic's": "Spic's",
  MANAMA: "MANAMA",
  Foodcraft: "Foodcraft",
  "Pure Spices": "Pure Spices",
  BHARAT: "BHARAT",
  "RAIS Master": "RAIS Master",
  "Commercial Food Service": "Commercial Food Service",
  "Packaging Solutions": "Packaging Solutions",
};

const FEATURED_BRANDS = new Set([
  "TRIKEN",
  "ITC Master Chef",
  "McCain",
  "Milky Mist",
  "Del Monte",
  "Amul",
  "Chef's Art",
  "Godrej",
  "Foodrite",
  "MANAMA",
  "Packaging Solutions",
]);

const IMG_BASE = "https://rais-agencies-rct.github.io/";

// All 100 genuine RAIS Agencies SKUs extracted from https://rais-agencies-rct.github.io/
const RAW_PRODUCTS = [
  // 1. Chicken & Non-Veg Snacks (6)
  ["CHICKEN-001", "TRIKEN CHICKEN MOMOS (1 Packet)", "TRIKEN", "cat-chicken-nonveg", "500g (25 Pieces)", "Packet", 500, "02071400", "Authentic TRIKEN Chef's frozen chicken momos (500g / 25 pieces pack, -18°C cold chain). Ready to steam, pan-fry, air-fry, or deep-fry with zero preservatives for cafes and fast food kitchens across Rayachoty & Annamayya District.", "assets/products/triken_chicken_momos_pack.jpg", true, true],
  ["CHICKEN-002", "ITC Master Chef Chicken Nuggets (1 KG)", "ITC Master Chef", "cat-chicken-nonveg", "1 KG", "Pack", 1000, "02071400", "ITC Master Chef Crunchy Frozen Chicken Nuggets (1 KG commercial pack, approx. 55 pieces). Golden crispy coating with quick 3-minute fryer turnaround for QSRs, burger joints & cafes across Rayachoty.", "assets/enhanced_insta_photos/01_Frozen_Chicken/itc_crunchy_chicken_nuggets_highres.jpg", true, true],
  ["CHICKEN-003", "ITC Master Chef Chicken Breast Strips (1.1 KG)", "ITC Master Chef", "cat-chicken-nonveg", "1.1 KG (Approx. 26 Pcs)", "Pack", 1100, "02071400", "ITC Master Chef easy-cook marinated Chicken Breast Strips (approx. 26 pieces, 1.1 KG pack). Juicy breaded chicken tenders & zinger-style strips for wraps, burgers & buckets across Rayachoty.", "assets/products/itc_chicken_breast_strips.jpg", true, false],
  ["CHICKEN-004", "NUTRICH CHICKEN BURGER PATTY (1 KG)", "Nutrich", "cat-chicken-nonveg", "1 KG", "Pack", 1000, "02071400", "Nutrich crispy Frozen Chicken Burger Patty (1 KG commercial pack). Herb-seasoned golden fried chicken patty sized for 4-inch sesame burger buns and cafe menus across Rayachoty & Annamayya District.", "assets/products/chicken_patty.jpg", false, true],
  ["CHICKEN-005", "NUTRICH CHICKEN POPCORN BALL (1 KG)", "Nutrich", "cat-chicken-nonveg", "1 KG", "Pack", 1000, "02071400", "Nutrich crispy Frozen Chicken Popcorn Balls (1 KG commercial pack). Bite-sized crunchy popcorn chicken for buckets, loaded fries & pizza toppings across Rayachoty.", "assets/enhanced_insta_photos/01_Frozen_Chicken/itc_chicken_popcorn_pack_highres.jpg", true, false],
  ["CHICKEN-006", "Crispy Chicken Spring Rolls (500g)", "RAIS Master", "cat-chicken-nonveg", "500g", "Pack", 500, "02071400", "Crispy Frozen Chicken Spring Rolls (500g commercial pack). Thin crunchy wrapper with spiced chicken filling for restaurant starters, platters & cafe rolls across Rayachoty.", "assets/enhanced_insta_photos/01_Frozen_Chicken/itc_chicken_spring_roll_pack.jpg", false, false],

  // 2. Veg Snacks & Fries (14)
  ["VEG-001", "AMUL FRENCH FRIES 9MM (2.5 KG)", "AMUL", "cat-veg-snacks-fries", "2.5 KG", "Bag", 2500, "20041000", "Amul Happy Treats 9mm Regular Cut Commercial French Fries (2.5 KG bulk pack). Crisp golden outer crunch & fluffy potato interior for cafes, fast food centers & cloud kitchens across Rayachoty.", "assets/enhanced_insta_photos/02_Veg_Snacks/amul_french_fries_9mm.jpg", true, true],
  ["VEG-002", "Hup Hup Crispy French Fries 6mm (2.5 KG)", "Hup Hup", "cat-veg-snacks-fries", "2.5 KG", "Bag", 2500, "20041000", "Hup Hup 6mm Shoestring Crispy French Fries (2.5 KG commercial pack). Thin-cut 6mm fast-fry potato fries for maximum portions per kg and long heat retention for Rayachoty QSR kitchens.", "assets/enhanced_insta_photos/02_Veg_Snacks/hup_hup_french_fries_6mm.jpg", true, true],
  ["VEG-003", "McCain Masala French Fries (1.5 KG)", "McCain", "cat-veg-snacks-fries", "1.5 KG", "Bag", 1500, "20041000", "McCain Masala French Fries (1.5 KG commercial pack). Zesty pre-seasoned crispy fries ready straight from freezer to fryer across Rayachoty.", "images/products/mccain_french_fries.png", true, false],
  ["VEG-004", "McCain Smiles Crispy Happy Potatoes (1.5 KG)", "McCain", "cat-veg-snacks-fries", "1.5 KG", "Bag", 1500, "20041000", "McCain Our Menu Signatures Smiles Crispy Happy Potatoes (fry or bake, no added preservatives). Popular crispy mashed-potato smiles for kids combos & cafe sides in Rayachoty.", "assets/products/mccain_smiles_1kg.jpg", false, true],
  ["VEG-005", "TRIKEN VEG MOMOS (1 Packet)", "TRIKEN", "cat-veg-snacks-fries", "500g (25 Pieces)", "Packet", 500, "20041000", "TRIKEN Frozen Veg Momos (500g / 25 pieces pack). Delicate thin wrapper stuffed with fresh spiced vegetables, ready to steam or deep-fry across Rayachoty & Annamayya District.", "images/products/veg_momos.jpg", true, true],
  ["VEG-006", "Chill Fill Aloo Tikki (1.5 KG)", "Chill Fill", "cat-veg-snacks-fries", "1.5 KG", "Pack", 1500, "20041000", "Chill Fill Frozen Aloo Tikki Burger Patties (1.5 KG commercial pack). Cook without thawing, zero added preservatives — crisp golden potato patties for burgers, wraps & chaat counters in Rayachoty.", "assets/products/chill_fill_aloo_tikki_1_5kg.jpg", false, false],
  ["VEG-007", "GODREJ PANEER POPS (1 KG)", "Godrej", "cat-veg-snacks-fries", "1 KG", "Pack", 1000, "20041000", "Godrej Yummiez Crispy Paneer Pops (1 KG commercial pack). Spiced cottage cheese cubes coated in crunchy breadcrumbs for vegetarian cafe menus & wraps across Rayachoty.", "images/products/paneer_pops.png", true, false],
  ["VEG-008", "GODREJ TANDOORI PANEER NUGGETS (1 KG)", "Godrej", "cat-veg-snacks-fries", "1 KG", "Pack", 1000, "20041000", "Godrej Yummiez Tandoori Paneer Nuggets (1 KG commercial pack). Smoky tandoori-seasoned paneer bites for platters, burgers & starter combos in Rayachoty.", "images/products/itc_cheese_jalapeno_nuggets.webp", false, false],
  ["VEG-009", "Godrej Cheesy Pizza Fingers (1 KG)", "Godrej", "cat-veg-snacks-fries", "1 KG", "Pack", 1000, "20041000", "Godrej Yummiez Cheesy Pizza Fingers (1 KG commercial pack). Crispy golden sticks filled with spiced mozzarella pizza filling — fast fryer turnaround for cafes & party platters in Rayachoty.", "images/products/itc_crispy_cheese_fills.webp", false, false],
  ["VEG-010", "ITC CHEESY CORN TRIANGLE (1 KG)", "ITC Master Chef", "cat-veg-snacks-fries", "1 KG", "Pack", 1000, "20041000", "ITC Master Chef Cheesy Corn Triangles (1 KG commercial pack). Crunchy golden triangle bites bursting with sweet corn and melted cheese for cafe combos in Rayachoty.", "assets/products/itc_cheesy_corn_triangles_real.jpg", true, false],
  ["VEG-011", "ITC Master Chef Crispy Veg Patty (1.2 KG)", "ITC Master Chef", "cat-veg-snacks-fries", "1.2 KG", "Pack", 1200, "20041000", "ITC Master Chef Crispy Veg Burger Patty (1.2 KG commercial pack). Crunchy herb vegetable burger patty crafted for commercial QSR burgers and sandwiches across Rayachoty.", "images/products/itc_veg_burger_patty.webp", false, true],
  ["VEG-012", "ITC PANEER PATTY (1.02 KG)", "ITC Master Chef", "cat-veg-snacks-fries", "1.02 KG", "Pack", 1020, "20041000", "ITC Master Chef Crunchy Spicy Paneer Burger Patty (1.02 KG commercial pack). Real cottage cheese slab coated in seasoned crisp crumbs for gourmet cafe burgers in Rayachoty.", "assets/products/godrej_yummiez_paneer_patty_real.jpg", false, false],
  ["VEG-013", "VEG SPRING ROLLS (500g)", "RAIS Master", "cat-veg-snacks-fries", "500g", "Pack", 500, "20041000", "Crispy Frozen Veg Spring Rolls (500g pack). Crunchy golden appetizer rolls filled with spiced cabbage, carrot & noodles for cafes and catering trays across Rayachoty.", "assets/products/enhanced_veg-013.jpg", false, false],
  ["VEG-014", "VEGGIE BALLS (1 KG)", "RAIS Master", "cat-veg-snacks-fries", "1 KG", "Pack", 1000, "20041000", "Crispy Frozen Veggie Balls (1 KG pack). Versatile Manchurian-ready & starter vegetable balls with quick frying convenience for Indo-Chinese & fast food outlets in Rayachoty.", "assets/products/hyfun_crispy_veggie_bites_1kg.jpg", false, false],

  // 3. Dairy Essentials & Sweet Corn (11)
  ["DAIRY-001", "Milky Mist Diced Mozzarella Pizza Cheese (1 KG)", "Milky Mist", "cat-dairy-sweetcorn", "1 KG", "Pouch", 1000, "04061000", "Milky Mist IQF Diced Mozzarella Pizza Cheese (1 KG commercial pouch, medium fat cow milk). Free-flowing diced cubes for zero clumping, elastic stretch & golden melt on pizzas, pasta bakes & garlic bread in Rayachoty.", "assets/products/milky_mist_mozzarella_1kg.jpg", true, true],
  ["DAIRY-002", "Milky Mist Diced Mozzarella Pizza Cheese (2 KG)", "Milky Mist", "cat-dairy-sweetcorn", "2 KG", "Pouch", 2000, "04061000", "Milky Mist IQF Diced Mozzarella Cheese (2 KG commercial bulk pouch, medium fat cow milk). Stored strictly at -18°C in our Rayachoty depot for instant high-stretch pizza melting, zero clumping & direct pizzeria carton dispatch.", "assets/products/milky_mist_mozzarella_2kg_freezer.jpg", true, true],
  ["DAIRY-003", "MILKY MIST CHEESE SLICE (765g)", "Milky Mist", "cat-dairy-sweetcorn", "765g", "Pack", 765, "04061000", "Milky Mist Processed Burger Cheese Slices (765g pack, individually wrapped). Rich creamy melt engineered for smash burgers, jumbo grilled sandwiches & wraps across Rayachoty.", "assets/products/milky_mist_cheese_slices_hd.jpg", true, false],
  ["DAIRY-004", "Milky Mist Malai Paneer Cubes (1 KG)", "Milky Mist", "cat-dairy-sweetcorn", "1 KG", "Pouch", 1000, "04061000", "Milky Mist Frozen Malai Paneer Cubes (1 KG commercial pouch). Soft, uniform pure-milk cottage cheese cubes for paneer tikka, tandoori pizza toppings, kadai paneer & curries across Rayachoty.", "assets/products/milky_mist_malai_paneer_cubes.jpg", true, false],
  ["DAIRY-005", "Amul Fresh Cream (1L)", "Amul", "cat-dairy-sweetcorn", "1 Litre", "Carton", 1000, "04061000", "Amul UHT Fresh Dairy Cream (1 Litre pack, 25% milk fat). Smooth velvety cooking & whipping cream for butter chicken, paneer makhani, white sauce pasta, chocolate ganache & desserts across Rayachoty.", "assets/enhanced_insta_photos/03_Dairy_Cheese/madhusudan_fresh_cream_carton_fruit_bowl.jpg", true, true],
  ["DAIRY-006", "Madhusudan Fresh Cream (1L)", "Madhusudan", "cat-dairy-sweetcorn", "1L Tetra Pack", "Carton", 1000, "04029110", "Madhusudan Fresh Dairy Cream Made From Fresh Milk (1L Tetra Pack, 25% milk fat). Velvety culinary cream for butter chicken, paneer gravies, fruit cream bowls, cold coffees, milkshakes & cakes across Rayachoty.", "assets/products/madhusudan_fresh_cream_studio.jpg", false, false],
  ["DAIRY-007", "Sudarshan Fresh Cream (1L)", "Sudarshan", "cat-dairy-sweetcorn", "1L Pouch", "Pouch", 1000, "04029110", "Sudarshan Culinary Dairy Fresh Cream (1L pouch). Thick uniform cream texture ideal for restaurant butter chicken gravies, dal makhani, white sauce pasta & cafe desserts in Rayachoty.", "assets/enhanced_insta_photos/03_Dairy_Cheese/madhusudan_fresh_cream_carton_fruit_bowl.jpg", false, false],
  ["DAIRY-008", "BUTTER NUTRILITE (500g)", "Nutrilite", "cat-dairy-sweetcorn", "500g", "Pack", 500, "04061000", "Nutrilite Commercial Table Butter / Fat Spread (500g brick). Ideal for pav bhaji, bun maska, grilled sandwiches, garlic bread & bakery browning across Rayachoty.", "assets/enhanced_insta_photos/03_Dairy_Cheese/nutrilite_professional_butter_boxes.jpg", false, false],
  ["DAIRY-009", "Chill Fill Potato Cheese Shotz (1 KG)", "Chill Fill", "cat-dairy-sweetcorn", "1 KG", "Pack", 1000, "04061000", "Chill Fill Potato Cheese Shotz (1 KG commercial pack, 0% trans fat, fry or bake). Golden crispy potato-crust nuggets stuffed with molten cheese — top cafe & QSR bestseller in Rayachoty.", "assets/products/chill_fill_potato_cheese_shotz_real.jpg", true, true],
  ["DAIRY-010", "SWEET CORN (1 KG)", "Fresh Agro", "cat-dairy-sweetcorn", "1 KG", "Bag", 1000, "04061000", "IQF Frozen American Sweet Corn Kernels (1 KG bulk pack). Bright, juicy tender corn kernels for sweet corn pizza toppings, masala butter corn cups, fried rice & sandwiches in Rayachoty.", "assets/enhanced_insta_photos/02_Veg_Snacks/american_sweet_corn_1kg.jpg", false, true],
  ["DAIRY-011", "Varuna Soft Medium Fat Paneer (Bulk Pack)", "Varuna", "cat-dairy-sweetcorn", "Bulk Pack (20 Servings)", "Pack", 1000, "04061000", "Varuna Soft Medium Fat Commercial Paneer (Vintage Agro Foods — 20 servings pack). Smooth, soft-cut cottage cheese ideal for restaurant paneer tikka, kadai paneer, curries & catering across Rayachoty & Annamayya District.", "assets/products/varuna_paneer_soft.jpg", false, false],

  // 4. Bakery, Buns & Pizza Bases (5)
  ["BAKERY-001", "BURGER BUN (1 Pc)", "Bake Fresh", "cat-bakery-buns", "1 Piece", "Piece", 60, "19059090", "Fresh Commercial Bakery Soft Burger Buns for crispy chicken, veg & paneer burgers across Rayachoty cafes and burger joints.", "assets/products/burger_buns.jpg", false, false],
  ["BAKERY-002", "PIZZA BASE 8 INCH (1 Packet)", "Bake Fresh", "cat-bakery-buns", "1 Packet", "Packet", 350, "19059090", "Fresh Par-Baked 8-Inch Commercial Pizza Base Crusts for pizzerias, cafes, bakeries & cloud kitchens across Rayachoty.", "images/products/pizza_base.jpg", true, false],
  ["BAKERY-003", "PIZZA BASE 9 INCH (5 Pcs)", "Bake Fresh", "cat-bakery-buns", "5 Pieces", "Packet", 750, "19059090", "Fresh Double-Proofed 9-Inch Commercial Pizza Base Crusts (5 pcs pack) for crispy hand-tossed style cafe pizzas across Rayachoty.", "images/products/pizza_base.jpg", false, false],
  ["BAKERY-004", "Fresh2Go / Signature 8.5\" Tortilla Wraps (10 Pcs / 480g)", "Signature", "cat-bakery-buns", "10 Pieces (480g)", "Pack", 480, "19059090", "Fresh2Go (Signature Foods) 8.5-Inch Soft Tortilla Wraps (10 pieces / 480g commercial pack). Easy-fold golden tortilla sheets for paneer wraps, chicken tikka rolls, tacos & quesadillas in Rayachoty.", "assets/products/fresh2go_tortilla_wrap_8_5.jpg", true, false],
  ["BAKERY-005", "Signature 10\" Tortilla Wraps (Jumbo Pack)", "Signature", "cat-bakery-buns", "Commercial Pack", "Pack", 650, "19059090", "Signature 10-Inch Commercial Soft Tortilla Wraps — flexible, tear-resistant flatbread sheets for jumbo shawarmas, Mexican burritos, chicken rolls & kathi wraps across Rayachoty.", "assets/enhanced_insta_photos/05_Bakery_Breading/signature_tortilla_wraps_stack.jpg", false, false],

  // 5. Food Packaging & Disposables (12)
  ["PKG-001", "Pizza Delivery Box 8x8 Printed Laminated (100 Nos)", "Packaging Solutions", "cat-food-packaging", "100 Nos (1.2 kg)", "Bundle", 1200, "48192020", "3-Ply Corrugated Printed Laminated 8x8 Pizza Delivery Box (100 Nos bundle). Breathable corrugated flute keeps medium 8-inch pizzas piping hot and crispy without steaming across Rayachoty.", "assets/products/pizza_boxes_8x8_printed_plain.jpg", true, true],
  ["PKG-002", "pizza box colour 8*8 laminated (100 Nos)", "Packaging Solutions", "cat-food-packaging", "100 Nos", "Bundle", 1200, "48192020", "Vibrant Colour Laminated Corrugated 8x8 Pizza Delivery Box (100 Nos bundle). Moisture-resistant gloss top keeps 8-inch takeaway pizzas crisp from oven to doorstep in Rayachoty.", "assets/products/pizza_boxes_8x8_printed_plain.jpg", false, false],
  ["PKG-003", "PIZZA BOX 9*9 PLAIN Laminated (100 Nos)", "Packaging Solutions", "cat-food-packaging", "100 Nos", "Bundle", 1500, "48192020", "3-Ply Corrugated Plain Laminated 9x9 Pizza Delivery Box (100 Nos bundle). Heavy-load crush-resistant cartons sized for 9-inch commercial pizzas across Rayachoty.", "images/products/kraft_pizza_box.jpg", true, false],
  ["PKG-004", "PLAIN PIZZA BOX 10*10 LAMINATED (100 Nos)", "Packaging Solutions", "cat-food-packaging", "100 Nos", "Bundle", 1800, "48192020", "3-Ply Corrugated Plain Laminated 10x10 Large Pizza Box (100 Nos bundle). Rigid crush-resistant large takeaway boxes for 10-inch family pizzas across Rayachoty.", "images/products/kraft_pizza_box.jpg", true, true],
  ["PKG-005", "Burger Box 4x4 Printed (100 Nos)", "Packaging Solutions", "cat-food-packaging", "100 Nos", "Pack", 1000, "48192020", "Printed Food-Grade Clamshell Burger & Pastry Box (4x4 inch, 100 Nos pack). Grease-resistant fold-lock takeaway cartons ideal for single burgers, puffs & pastries across Rayachoty.", "assets/products/chicken_box_4_5x8.jpg", true, false],
  ["PKG-006", "Burger Box 5x5 Printed (100 Nos)", "Packaging Solutions", "cat-food-packaging", "100 Nos", "Pack", 1250, "48192020", "Printed Jumbo Clamshell Burger & Cake Box (5x5 inch, 100 Nos pack). Sturdy lock-tab cartons built for double patty burgers, mini cakes & bakery takeaways across Rayachoty.", "assets/products/burger_pastry_boxes_trio.jpg", false, false],
  ["PKG-007", "Chicken Delivery Box 4.5x8 (100 Nos)", "Packaging Solutions", "cat-food-packaging", "100 Nos", "Pack", 1400, "48192020", "Commercial Fried Chicken Strips & Snack Delivery Box (4.5x8 inch, 100 Nos pack). Ventilated takeaway food carton for strips, momos, nuggets & wraps across Rayachoty.", "assets/products/burger_pastry_boxes_trio.jpg", false, false],
  ["PKG-008", "Fried Chicken Buckets (34 Pcs)", "Packaging Solutions", "cat-food-packaging", "34 Pieces", "Bundle", 1100, "48192020", "Printed Commercial Fried Chicken Buckets with Lids (34 Pieces bundle). Heavy-duty greaseproof paper tubs built for crispy fried chicken, hot wings & popcorn buckets across Rayachoty.", "assets/products/fried_chicken_buckets_trio.jpg", true, true],
  ["PKG-009", "KFC BUCKET (34 Pieces)", "Packaging Solutions", "cat-food-packaging", "34 Pieces", "Bundle", 1100, "48192020", "KFC-Style Heavy-Duty Printed Chicken Buckets (34 Pieces pack). Premium takeaway tubs preserving crispy crust texture for family chicken combos across Rayachoty.", "assets/products/fried_chicken_buckets_trio.jpg", false, false],
  ["PKG-010", "40 GSM OGR Butter Paper Wrapping Sheets (1 KG)", "Packaging Solutions", "cat-food-packaging", "1 KG", "Pack", 1000, "48192020", "Food-Grade 40 GSM Oil & Grease Resistant (OGR) Butter Paper Sheets (1 KG bulk pack). Non-stick hygienic wrapping paper for shawarmas, burgers, kathi rolls, parathas & fries baskets in Rayachoty.", "assets/products/butter_paper_pack_hd.jpg", true, false],
  ["PKG-011", "Mayonnaise Portion Cups 35ml (1 Packet)", "Packaging Solutions", "cat-food-packaging", "1 Packet", "Packet", 250, "48192020", "Clear Food-Grade 35ml Mayonnaise & Dip Portion Cups with Hinged Lids (1 Packet). Leak-proof chutney & mayo cups for momos, fries & burger parcel orders in Rayachoty.", "assets/products/mayo_portion_cups.jpg", false, false],
  ["PKG-012", "Tissue papers (1 KG)", "Packaging Solutions", "cat-food-packaging", "1 KG", "Pack", 1000, "48192020", "Soft Absorbent Commercial Paper Napkins / Tissue Papers (1 KG bulk pack). Cost-effective QSR table & parcel tissues for restaurants, bakeries & fast food vans in Rayachoty.", "assets/products/tissue_papers_pack_hd.jpg", false, false],

  // 6. Gourmet Sauces & Mayonnaise (28)
  ["SAUCE-001", "Del Monte Eggless Classic Mayonnaise Premium (1 KG)", "Del Monte", "cat-sauces-mayo", "1 KG", "Pouch", 1000, "21039090", "Del Monte Premium Eggless Veg Classic Mayonnaise (1 KG pouch). Thick, creamy heat-stable mayonnaise for burgers, coleslaw, sandwiches & chilled momo dips in Rayachoty.", "assets/products/delmonte_eggless_mayo_1kg.jpg", true, true],
  ["SAUCE-002", "Del Monte Tandoori Mayo (1 KG)", "Del Monte", "cat-sauces-mayo", "1 KG", "Pouch", 1000, "21039090", "Del Monte smoky commercial Tandoori Mayonnaise (1 KG spout pouch). Rich roasted-spice mayo dip for momos, paneer tikka pizzas, rolls & grilled sandwiches across Rayachoty.", "assets/products/delmonte_tandoori_mayo_hd.jpg", true, true],
  ["SAUCE-003", "DELMONTE PIZZA PASTA SAUCE (1kg)", "Del Monte", "cat-sauces-mayo", "1 KG", "Pouch", 1000, "21039090", "Del Monte Pizza & Pasta Sauce (1 KG commercial pouch). Authentic Italian herb & vine-ripened tomato base ready to spread straight onto pizza crusts or toss into pastas in Rayachoty.", "assets/products/delmonte_pizza_pasta_hd.jpg", true, true],
  ["SAUCE-004", "DELMONTE CREAMY CHEESE SAUCE (1kg)", "Del Monte", "cat-sauces-mayo", "1 KG", "Pouch", 1000, "21039090", "Del Monte velvety Creamy Cheese Sauce (1 KG pouch). Ready-to-pour melted cheddar-style cheese blend for loaded fries, nachos, burgers & mac and cheese in Rayachoty.", "assets/products/delmonte_creamy_cheese.jpg", true, false],
  ["SAUCE-005", "Del Monte Barbeque Sauce (1 KG)", "Del Monte", "cat-sauces-mayo", "1 KG", "Pouch", 1000, "21039090", "Del Monte smoky sweet Commercial Barbeque Sauce (1 KG pouch). Glossy BBQ glaze for grilled wings, BBQ paneer pizza, smoky burgers & wraps in Rayachoty.", "assets/products/delmonte_barbeque_sauce_hd.jpg", false, false],
  ["SAUCE-006", "Del Monte Tomato Ketchup (1.1 KG Spout Pack)", "Del Monte", "cat-sauces-mayo", "1.1 KG Spout Pouch", "Pouch", 1100, "21039090", "Del Monte rich tangy Tomato Ketchup (1.1 KG commercial refill pouch). Thick high-yield hotel tomato sauce ideal for squeeze bottle refills & fast food counters in Rayachoty.", "assets/products/delmonte_ketchup_bottle.jpg", false, false],
  ["SAUCE-007", "DELMONTE KETCHUP (8g Pkt Dispenser)", "Del Monte", "cat-sauces-mayo", "8g Pkt Dispenser", "Box", 800, "21039090", "Del Monte single-serve Tomato Ketchup 8g Sachets (commercial dispenser box). Hygienic takeaway tomato ketchup pouches for pizza delivery, burger boxes & cloud kitchens in Rayachoty.", "assets/products/mayank_gold_ketchup_9g.jpg", false, false],
  ["SAUCE-008", "SCHEZWAN SAUCE Culinary (1.1 KG)", "Del Monte", "cat-sauces-mayo", "1.1 KG", "Pouch", 1100, "21039090", "Del Monte Culinary Schezwan Sauce (1.1 KG commercial pouch). Fiery red chilli garlic Schezwan stir-fry sauce for momos, fried rice, crispy chicken & hakka noodles in Rayachoty.", "assets/products/enhanced_sauces-019.jpg", false, true],
  ["SAUCE-009", "FOODRITE SALAD MAYONNAISE (1 KG)", "Foodrite", "cat-sauces-mayo", "1 KG", "Pouch", 1000, "21039090", "Foodrite Eggless Commercial Salad Mayonnaise (1 KG pack). Economical smooth white dressing for fast food rolls, sandwiches, burgers & street food counters in Rayachoty.", "assets/products/enhanced_sauces-014.jpg", false, false],
  ["SAUCE-010", "Foodrite Burger Dressing & Mayo Sauce (1 KG)", "Foodrite", "cat-sauces-mayo", "1 KG", "Pouch", 1000, "21039090", "Foodrite creamy Burger Dressing & Sandwich Spread (1 KG spout pouch). Tangy spiced mayonnaise blend crafted for gourmet cafe burgers, subs & sliders across Rayachoty.", "images/products/foodrite_mayonnaise.jpg", false, false],
  ["SAUCE-011", "FOODRITE TOMATO KETCHUP (1 KG)", "Foodrite", "cat-sauces-mayo", "1 KG", "Pouch", 1000, "21039090", "Foodrite Commercial Tomato Ketchup (1 KG pack). High-value tangy ketchup pouch tailored for fast food carts, snacks & sandwich outlets in Rayachoty.", "assets/products/foodrite_tomato_ketchup_1kg.jpg", false, false],
  ["SAUCE-012", "Foodrite Tomato Ketchup Commercial Can (5 KG)", "Foodrite", "cat-sauces-mayo", "5 KG Can", "Can", 5000, "21039090", "Foodrite Commercial Tomato Ketchup (5 KG bulk can / jar). High-economy canteen & hotel tomato ketchup supply across Rayachoty & Annamayya District.", "assets/products/foodrite_tomato_ketchup_5kg_can.jpg", false, false],
  ["SAUCE-013", "Foodrite Green Chilli Sauce (5 KG)", "Foodrite", "cat-sauces-mayo", "5 KG", "Can", 5000, "21039090", "Foodrite / Meal Time Green Chilli Sauce (5 KG bulk commercial can). Spicy green pepper sauce built for high-volume Indo-Chinese noodles, fried rice & manchurian kitchens in Rayachoty.", "assets/enhanced_insta_photos/04_Sauces_Condiments/bulk_5l_chilli_sauces_vinegar_cans.jpg", false, false],
  ["SAUCE-014", "Mrs. Foodrite Veg Mayonnaise Sachets (8g Takeaway Pack)", "Foodrite", "cat-sauces-mayo", "8g Packet Dispenser", "Box", 800, "21039090", "Mrs. Foodrite 8g Single-Serve Veg Mayonnaise Sachets (bulk dispenser pack, MRP ₹2.00 pouch). Hygienic leak-proof takeaway mayo sachets for momos, burgers & shawarmas in Rayachoty.", "assets/products/foodrite_veg_mayo_sachets_8g.jpg", false, false],
  ["SAUCE-015", "MAYANK GOLD KETCHUP (9g Packet)", "Mayank Gold", "cat-sauces-mayo", "9g Packet Dispenser", "Box", 900, "21039090", "Mayank Gold single-serve Tomato Ketchup (9g takeaway sachet dispenser). Compact cost-saving tomato sauce sachets for pizza boxes & snack parcels in Rayachoty.", "assets/products/ketchup_sachets_hd.jpg", false, false],
  ["SAUCE-016", "Chef's Art Japanese Style Panko Bread Crumbs (1 KG)", "Chef's Art", "cat-sauces-mayo", "1 KG Pouch", "Pouch", 1000, "19059090", "Chef's Art Japanese Style Panko Bread Crumbs (1 KG commercial pouch — Designed for Chefs). Crisp golden airy flakes engineered for crunchy fried chicken, zinger burgers, fish/paneer cutlets & cafe appetizers in Rayachoty.", "assets/products/chefs_art_panko_breadcrumbs.jpg", true, false],
  ["SAUCE-017", "Golden Crown Japanese Style Panko Bread Crumbs (1 KG)", "Golden Crown", "cat-sauces-mayo", "1 KG Pouch", "Pouch", 1000, "19059090", "Golden Crown Original Japanese Style Panko Bread Crumbs (1 KG pack). Light flaky white bread crumbs crafted from freshly baked bread for ultra-crispy fried chicken, paneer cutlets & nuggets in Rayachoty.", "assets/products/golden_crown_panko_clean.jpg", false, false],
  ["SAUCE-018", "Habit & Del Monte Sliced Jalapenos (Bulk Tin)", "Habit / Del Monte", "cat-sauces-mayo", "Bulk Commercial Tin", "Tin", 850, "20059900", "Habit & Del Monte crisp pickled Sliced Green Jalapenos in bulk commercial tin. Tangy spicy pepper rings essential for pizzas, loaded nachos, subs & burgers across Rayachoty.", "assets/products/habit_mushrooms_babycorn_jalapenos.jpg", false, false],
  ["SAUCE-019", "Habit Canned Button Mushroom (800g)", "Habit", "cat-sauces-mayo", "800g Tin", "Tin", 800, "20031000", "Premium whole button mushrooms in brine from Habit. Ready-to-slice topping for commercial pizzerias, pastas, burger stuffing, and continental gravies.", "assets/products/habit_mushrooms_babycorn_jalapenos.jpg", false, false],
  ["SAUCE-020", "Habit Canned Whole Baby Corn (800g)", "Habit", "cat-sauces-mayo", "800g Tin", "Tin", 800, "20058000", "Crisp tender whole baby corn in brine from Habit. Essential for Chinese wok dishes, pizza toppings, fried rice, manchurian, and cafe stir-fry.", "assets/products/habit_mushrooms_babycorn_jalapenos.jpg", false, false],
  ["SAUCE-021", "Meal Time Dark Soya Sauce (5kg / 1kg)", "Meal Time", "cat-sauces-mayo", "5kg Can / 1kg Bottle", "Can", 5000, "21031000", "Rich dark color and savory umami profile from Meal Time for authentic Indo-Chinese fried rice, noodles, and manchurian gravy.", "assets/products/meal_time_5kg_sauces_trio.jpg", false, false],
  ["SAUCE-022", "Meal Time Green Chilli Sauce (5kg / 1kg)", "Meal Time", "cat-sauces-mayo", "5kg Can / 1kg Bottle", "Can", 5000, "21039090", "Zesty green pepper sauce from Meal Time for Indo-Chinese cooking, chaat counters, and snack seasoning.", "assets/products/meal_time_5kg_sauces_trio.jpg", false, false],
  ["SAUCE-023", "Meal Time Red Chilli Sauce (5kg / 1kg)", "Meal Time", "cat-sauces-mayo", "5kg Can / 1kg Bottle", "Can", 5000, "21039090", "Sharp tangy and spicy red chilli condiment from Meal Time for street fast food counters, momo dips, wraps, and rolls.", "assets/products/meal_time_5kg_sauces_trio.jpg", false, false],
  ["SAUCE-024", "Commercial Synthetic White Vinegar (1 L)", "Meal Time / Foodrite", "cat-sauces-mayo", "1 L Bottle", "Bottle", 1000, "22090000", "High purity commercial synthetic white vinegar for Chinese fast food marinations, noodles, manchurian gravies, and pickling.", "assets/enhanced_insta_photos/04_Sauces_Condiments/bulk_5l_chilli_sauces_vinegar_cans.jpg", false, false],
  ["SAUCE-025", "Spic's Culinary Sauce (1 KG)", "Spic's", "cat-sauces-mayo", "1 KG Pouch", "Pouch", 1000, "21039090", "Chef-grade finishing culinary sauce from Spic's for sizzling platters, continental kitchen marinades, and cafe gravies.", "assets/products/spics_sauce_5kg_hd.jpg", false, false],
  ["SAUCE-026", "Spic's Hot Chilli Sauce (5 KG)", "Spic's", "cat-sauces-mayo", "5 KG Jar", "Jar", 5000, "21039090", "Extra pungent bulk commercial hot chilli sauce from Spic's for Indo-Chinese wok cooking, fast food noodles, and dipping counters.", "assets/products/spics_sauce_5kg_hd.jpg", false, false],
  ["SAUCE-027", "Spicy Pizza pasta sauce (1 KG)", "Commercial Food Service", "cat-sauces-mayo", "1 KG", "Pouch", 1000, "21039090", "Commercial Spiced Pizza & Pasta Sauce (1 KG pouch). Savoury tomato herb spread engineered for quick pizza base assembly & penne arrabbiata in Rayachoty.", "assets/products/delmonte_spicy_pizza_pasta_hd.jpg", false, false],
  ["SAUCE-028", "TOMATO SAUCE 5KG CAN (5 KG)", "Commercial Food Service", "cat-sauces-mayo", "5 KG", "Can", 5000, "21039090", "Commercial Bulk Tomato Sauce (5 KG hotel can). Economical restaurant tomato condiment jar for snack centers and catering kitchens across Rayachoty.", "assets/enhanced_insta_photos/04_Sauces_Condiments/bulk_5l_chilli_sauces_vinegar_cans.jpg", false, false],

  // 7. Mojito Syrups & Fruit Crushes (14)
  ["SYRUP-001", "Del Monte Foodcraft Chocolate Syrup (1 KG)", "Del Monte", "cat-syrups-crushes", "1kg Squeeze Bottle", "Bottle", 1000, "21069099", "Del Monte Quality Foodcraft Rich Chocolate Syrup (1 KG squeeze bottle). Smooth velvety cocoa syrup engineered for cafe cold coffees, thick chocolate shakes, sundae ice creams & brownies in Rayachoty.", "assets/products/delmonte_foodcraft_chocolate_syrup.jpg", true, true],
  ["SYRUP-002", "Foodcraft Commercial Chocolate Syrup (1 KG)", "Foodcraft", "cat-syrups-crushes", "1kg Bottle", "Bottle", 1000, "21069099", "High-yield commercial chocolate syrup from Foodcraft for juice centers, bakery cake drizzles, and thick shake preparation.", "assets/products/delmonte_foodcraft_chocolate_syrup.jpg", false, false],
  ["SYRUP-003", "Mrs. Foodrite Chocolate Dressing (1.3 KG)", "Foodrite", "cat-syrups-crushes", "1.3 kg", "Bottle", 1300, "21069099", "Mrs. Foodrite Thick Chocolate Dressing (1.3 KG squeeze bottle). Glossy rich cocoa topping for thick shakes, waffle drizzles, pancakes, sundaes & dessert parlours in Rayachoty.", "assets/products/mrs_foodrite_chocolate_dressing_1_3kg.jpg", false, true],
  ["SYRUP-004", "Foodrite Blackcurrant Fruit Crush (1kg)", "Foodrite", "cat-syrups-crushes", "1kg", "Bottle", 1000, "21069099", "Foodrite Blackcurrant Dessert & Shake Fruit Crush (1 KG bottle). Rich berry flavour for thick milkshakes, lassis, mocktails & ice cream sundaes in Rayachoty.", "assets/products/enhanced_syrups-002.jpg", false, false],
  ["SYRUP-005", "Foodrite Blueberry Fruit Crush (1kg)", "Foodrite", "cat-syrups-crushes", "1kg", "Bottle", 1000, "21069099", "Foodrite Blueberry Dessert & Shake Fruit Crush (1 KG bottle). Tangy sweet blueberry concentrate for cafe coolers, mojitos, smoothies & cheesecake toppings in Rayachoty.", "assets/products/enhanced_syrups-003.jpg", false, false],
  ["SYRUP-006", "Foodrite Butterscotch Fruit Crush (1kg)", "Foodrite", "cat-syrups-crushes", "1kg", "Bottle", 1000, "21069099", "Foodrite Butterscotch Dessert & Shake Fruit Crush (1 KG bottle). Caramel-nut butterscotch topping for ice creams, thick shakes & bakery cakes in Rayachoty.", "assets/products/enhanced_syrups-004.jpg", false, false],
  ["SYRUP-007", "Foodrite Strawberry Fruit Crush (1kg)", "Foodrite", "cat-syrups-crushes", "1kg", "Bottle", 1000, "21069099", "Foodrite Strawberry Dessert & Shake Fruit Crush (1 KG bottle). Classic strawberry crush for thickshakes, faloodas, mojitos & fruit creams across Rayachoty.", "assets/products/enhanced_syrups-005.jpg", false, false],
  ["SYRUP-008", "MANAMA Blue Curacao Bar Syrup (1 L)", "MANAMA", "cat-syrups-crushes", "1 Bottle", "Bottle", 1000, "21069099", "Verified commercial wholesale supply from MANAMA. Pack size: 1 Bottle. Ideal for blue lagoon coolers, mocktails, and cafe sodas.", "images/products/mojito_blue_curacao.jpg", true, false],
  ["SYRUP-009", "MANAMA Lime & Mint Mojito Syrup (1 L)", "MANAMA", "cat-syrups-crushes", "1 Bottle", "Bottle", 1000, "21069099", "Verified commercial wholesale supply from MANAMA. Pack size: 1 Bottle. Classic virgin mojito base for cafes and QSR beverage counters.", "images/products/mojito_lime_mint.jpg", true, true],
  ["SYRUP-010", "MANAMA Blueberry Syrup (1L)", "MANAMA", "cat-syrups-crushes", "1L", "Bottle", 1000, "21069099", "Verified commercial wholesale supply from MANAMA. Pack size: 1L.", "assets/products/manama_bar_syrups_shelf.jpg", false, false],
  ["SYRUP-011", "MANAMA Chilli Guava Syrup (1L)", "MANAMA", "cat-syrups-crushes", "1L", "Bottle", 1000, "21069099", "Verified commercial wholesale supply from MANAMA. Pack size: 1L.", "assets/products/manama_bar_syrups_shelf.jpg", false, false],
  ["SYRUP-012", "MANAMA Green Apple Syrup (1L)", "MANAMA", "cat-syrups-crushes", "1L", "Bottle", 1000, "21069099", "Verified commercial wholesale supply from MANAMA. Pack size: 1L.", "assets/products/manama_bar_syrups_shelf.jpg", false, false],
  ["SYRUP-013", "MANAMA Orange Syrup (1L)", "MANAMA", "cat-syrups-crushes", "1L", "Bottle", 1000, "21069099", "Verified commercial wholesale supply from MANAMA. Pack size: 1L.", "assets/products/manama_bar_syrups_shelf.jpg", false, false],
  ["SYRUP-014", "MANAMA Spicy Mango Syrup (1L)", "MANAMA", "cat-syrups-crushes", "1L", "Bottle", 1000, "21069099", "Verified commercial wholesale supply from MANAMA. Pack size: 1L.", "assets/products/manama_bar_syrups_shelf.jpg", false, false],

  // 8. Spices, Seasonings & Breading (10)
  ["SPICE-001", "Chef's Art / VKL Crispy Cajun Breading Mix (1 KG)", "Chef's Art", "cat-spices-seasonings", "1 KG", "Pouch", 1000, "09109929", "Chef's Art Crispy Cajun Breading Mix (1 KG commercial pouch — Trusted since 1935, designed for chefs). Long-lasting crunchy fried chicken, zinger & wings coating mix across Rayachoty.", "assets/products/chefs_art_cajun_breading_mix.jpg", true, true],
  ["SPICE-002", "Chef's Art / VKL Extra Hot & Spicy Marinade (1 KG)", "Chef's Art", "cat-spices-seasonings", "1 KG", "Pouch", 1000, "09109929", "Chef's Art Extra Hot & Spicy Wet/Dry Chicken Marinade (1 KG pouch). Deep fiery seasoning rub for fried chicken wings, lollipops & crispy chicken strips across Rayachoty.", "assets/products/chefs_art_hot_spicy_marinade.jpg", true, false],
  ["SPICE-003", "Chef's Art / VKL Peri Peri Seasoning Sprinkler", "Chef's Art", "cat-spices-seasonings", "250g", "Pack", 250, "09109929", "Zesty Peri-Peri / Piri-Piri Commercial Seasoning Sprinkler Powder (250g & bulk Chef's Art sprinkler pouch) for crispy French fries, potato wedges, popcorn chicken & wraps in Rayachoty.", "assets/products/vkl_peri_peri_sprinkler_hd.jpg", true, true],
  ["SPICE-004", "Chef's Art Hot Chilli Flakes (150 Sachets Box)", "Chef's Art", "cat-spices-seasonings", "150 Sachets Box (0.6g each)", "Box", 90, "09109929", "Chef's Art Hot Chilli Flakes Single-Serve Sachets (150 x 0.6g Box — Trusted since 1935). Mess-free portioned pizza, garlic bread & fast-food takeaway sachets stocked fresh at RAIS Agencies, Rayachoty.", "assets/products/chefs_art_hot_chilli_flakes_150_sachets.jpg", false, false],
  ["SPICE-005", "Crushed Red Chilli Flakes (1 KG & Sachets)", "BHARAT", "cat-spices-seasonings", "1 KG", "Pack", 1000, "09109929", "Crushed Hot Red Chilli Flakes (1 KG bulk pack & Frutin's / Chef's Art single-serve takeaway sachets). Crisp spicy pizza, pasta, garlic bread & fries seasoning across Rayachoty.", "assets/products/chilli_flakes.jpg", false, false],
  ["SPICE-006", "Pizza Oregano Spice Mix & Sprinklers (1/2 KG & Bulk)", "Chef's Art / VKL", "cat-spices-seasonings", "500g", "Pack", 500, "09109929", "Commercial Pizza Oregano Spice Mix, Italian Herbs & Chef's Art Oregano / Chilli Garlic Sprinklers (500g / bulk pouches & Frutin's sachets) for pizzerias & garlic bread in Rayachoty.", "assets/products/big_bell_oregano_back.jpg", false, false],
  ["SPICE-007", "CHILLY POWDER (1 KG)", "Pure Spices", "cat-spices-seasonings", "1 KG", "Pack", 1000, "09109929", "Pure ground Red Chilly Powder (1 KG commercial pack). Bright natural colour and balanced pungency for commercial kitchen curries, fryums & marinades across Rayachoty.", "assets/products/chilli_powder_depot_real.jpg", false, false],
  ["SPICE-008", "CHILLY POWDER NO 1 PICKLE (1 KG)", "Pure Spices", "cat-spices-seasonings", "1 KG", "Pack", 1000, "09109929", "Premium No.1 Pickle Grade Red Chilly Powder (1 KG pack). Extra-vibrant deep red spice powder tailored for restaurant gravies, tandoori marinades & commercial pickling in Rayachoty.", "assets/products/chilli_powder_depot_real.jpg", false, false],
  ["SPICE-009", "CORIANDER POWDER (1 KG)", "Pure Spices", "cat-spices-seasonings", "1 KG", "Pack", 1000, "09109929", "Pure Aroma Ground Coriander (Dhaniya) Powder (1 KG commercial pack). Freshly milled aromatic base spice for hotel curries, gravies & masala blends in Rayachoty.", "assets/products/coriander_powder_depot_real.jpg", false, false],
  ["SPICE-010", "TURMERIC POWDER (1 KG)", "Pure Spices", "cat-spices-seasonings", "1 KG", "Pack", 1000, "09109929", "Pure vibrant Haldi / Turmeric Powder (1 KG commercial pack). High-curcumin commercial grade turmeric for restaurants, caterers & kitchen marinations across Rayachoty.", "assets/products/turmeric_powder_depot_real.jpg", false, false],
];

if (RAW_PRODUCTS.length !== 100) {
  throw new Error(`Expected 100 products, got ${RAW_PRODUCTS.length}`);
}

const catMap = new Map(CATEGORIES.map((c) => [c.id, c]));
const brandsMap = new Map();

for (const row of RAW_PRODUCTS) {
  const rawBrand = row[2];
  const brandName = BRAND_NORMALIZATION[rawBrand] ?? rawBrand;
  const brandSlug = slugify(brandName);
  if (!brandsMap.has(brandSlug)) {
    brandsMap.set(brandSlug, {
      id: `brand-${brandSlug}`,
      name: brandName,
      slug: brandSlug,
      isFeatured: FEATURED_BRANDS.has(brandName) ? 1 : 0,
    });
  }
}

const lines = [];
lines.push("-- Official RAIS Agencies Catalog Seed (100 Real SKUs from https://rais-agencies-rct.github.io/)");
lines.push("-- Removes temporary Stage 1 sample placeholders and populates genuine categories, brands, products, and photos.");
lines.push("-- NOTE: No prices or arbitrary numeric stock counts are fabricated; Admin sets exact retail & wholesale pricing in Stage 5.");
lines.push("");
lines.push("UPDATE delivery_settings SET");
lines.push("  origin_address = 'Door No. 63/1, Beside Indel Money Bank, Sundupalli Road, Opp. Reddies Colony, Rayachoty – 516269',");
lines.push("  frozen_eta_text = 'Same-day Rayachoty depot dispatch & scheduled local routes (within 50 km)'");
lines.push("WHERE id = 1;");
lines.push("");
lines.push("-- Clean up Stage 1 sample placeholder items & temporary sample brand/category slots");
lines.push("DELETE FROM product_images WHERE product_id LIKE 'prod-sample-%';");
lines.push("DELETE FROM products WHERE is_sample_placeholder = 1;");
lines.push("DELETE FROM brands WHERE id IN ('brand-sample-pkg', 'brand-sample-frz');");
lines.push("DELETE FROM categories WHERE id LIKE 'cat-%' AND id NOT IN (" + CATEGORIES.map((c) => sqlEscape(c.id)).join(", ") + ");");
lines.push("");

// Brands
lines.push("INSERT INTO brands (id, name, slug, logo_url, description, is_featured, is_active) VALUES");
const brandValues = Array.from(brandsMap.values()).map(
  (b) =>
    `  (${sqlEscape(b.id)}, ${sqlEscape(b.name)}, ${sqlEscape(b.slug)}, NULL, ${sqlEscape(`Official ${b.name} commercial supply stocked by RAIS Agencies, Rayachoty.`)}, ${b.isFeatured}, 1)`
);
lines.push(brandValues.join(",\n"));
lines.push("ON CONFLICT(id) DO UPDATE SET name = excluded.name, slug = excluded.slug, description = excluded.description, is_featured = excluded.is_featured, is_active = 1;");
lines.push("");

// Categories
lines.push("INSERT INTO categories (id, parent_id, name, slug, fulfilment_type, description, image_url, sort_order, is_active) VALUES");
const catValues = CATEGORIES.map(
  (c) =>
    `  (${sqlEscape(c.id)}, NULL, ${sqlEscape(c.name)}, ${sqlEscape(c.slug)}, ${sqlEscape(c.fulfilment)}, ${sqlEscape(c.description)}, ${sqlEscape(c.imageUrl)}, ${c.sortOrder}, 1)`
);
lines.push(catValues.join(",\n"));
lines.push("ON CONFLICT(id) DO UPDATE SET name = excluded.name, slug = excluded.slug, fulfilment_type = excluded.fulfilment_type, description = excluded.description, image_url = excluded.image_url, sort_order = excluded.sort_order, is_active = 1;");
lines.push("");

// Products
lines.push("INSERT INTO products (id, sku, name, slug, category_id, brand_id, fulfilment_type, short_description, description, specifications_json, pack_size, unit, weight_grams, carton_quantity, min_order_qty, is_featured, is_best_seller, is_new_arrival, is_temporarily_unavailable, is_active, is_sample_placeholder) VALUES");

const usedSlugs = new Set();
const productValues = [];
const imageValues = [];

RAW_PRODUCTS.forEach((row, index) => {
  const [sku, name, rawBrand, catId, packSize, unit, weightGrams, hsn, desc, relImg, isFeatured, isBestSeller] = row;
  const cat = catMap.get(catId);
  const brandName = BRAND_NORMALIZATION[rawBrand] ?? rawBrand;
  const brandId = `brand-${slugify(brandName)}`;

  let slug = slugify(name);
  if (usedSlugs.has(slug)) {
    slug = `${slug}-${sku.toLowerCase()}`;
  }
  usedSlugs.add(slug);

  const id = `prod-${sku.toLowerCase()}`;
  const isNewArrival = index % 5 === 0 ? 1 : 0;
  const specs = JSON.stringify({
    "HSN Code": hsn,
    Brand: brandName,
    Category: cat.name,
    "Fulfilment Group":
      cat.fulfilment === "LOCAL_FROZEN"
        ? "LOCAL_FROZEN (50 km Rayachoty Cold-Chain)"
        : "NATIONAL_PACKAGING (Pan-India Courier)",
    "Depot Status": "Ready Stock · Quote / Admin Pricing Pending",
  });

  const shortDesc = desc.length > 140 ? `${desc.slice(0, 137)}...` : desc;

  productValues.push(
    `  (${sqlEscape(id)}, ${sqlEscape(sku)}, ${sqlEscape(name)}, ${sqlEscape(slug)}, ${sqlEscape(catId)}, ${sqlEscape(brandId)}, ${sqlEscape(cat.fulfilment)}, ${sqlEscape(shortDesc)}, ${sqlEscape(desc)}, ${sqlEscape(specs)}, ${sqlEscape(packSize)}, ${sqlEscape(unit)}, ${weightGrams}, NULL, 1, ${isFeatured ? 1 : 0}, ${isBestSeller ? 1 : 0}, ${isNewArrival}, 0, 1, 0)`
  );

  const primaryUrl = `${IMG_BASE}${relImg}`;
  const secondarySpecUrl =
    cat.fulfilment === "LOCAL_FROZEN"
      ? "/assets/placeholders/frozen-coldchain-view.svg"
      : "/assets/placeholders/packaging-spec-view.svg";

  imageValues.push(
    `  (${sqlEscape(`img-${sku.toLowerCase()}-1`)}, ${sqlEscape(id)}, ${sqlEscape(primaryUrl)}, ${sqlEscape(name)}, 1, 0, 0)`
  );
  imageValues.push(
    `  (${sqlEscape(`img-${sku.toLowerCase()}-2`)}, ${sqlEscape(id)}, ${sqlEscape(secondarySpecUrl)}, ${sqlEscape(`${name} — fulfilment guide`)}, 0, 1, 1)`
  );
});

lines.push(productValues.join(",\n"));
lines.push("ON CONFLICT(id) DO UPDATE SET sku = excluded.sku, name = excluded.name, slug = excluded.slug, category_id = excluded.category_id, brand_id = excluded.brand_id, fulfilment_type = excluded.fulfilment_type, short_description = excluded.short_description, description = excluded.description, specifications_json = excluded.specifications_json, pack_size = excluded.pack_size, unit = excluded.unit, weight_grams = excluded.weight_grams, is_featured = excluded.is_featured, is_best_seller = excluded.is_best_seller, is_new_arrival = excluded.is_new_arrival, is_active = 1, is_sample_placeholder = 0;");
lines.push("");

// Product Images
lines.push("INSERT INTO product_images (id, product_id, image_url, alt_text, is_primary, is_placeholder, sort_order) VALUES");
lines.push(imageValues.join(",\n"));
lines.push("ON CONFLICT(id) DO UPDATE SET image_url = excluded.image_url, alt_text = excluded.alt_text, is_primary = excluded.is_primary, is_placeholder = excluded.is_placeholder, sort_order = excluded.sort_order;");
lines.push("");

const outPath = path.resolve("apps/api/seeds/0002_rais_official_catalog.sql");
fs.writeFileSync(outPath, lines.join("\n"));
console.log(`Wrote ${outPath} with ${RAW_PRODUCTS.length} products, ${CATEGORIES.length} categories, ${brandsMap.size} brands.`);
