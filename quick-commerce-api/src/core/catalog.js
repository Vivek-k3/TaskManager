'use strict';

// Canonical product catalog used by the simulated data layer. Every product
// gets platform-specific pricing/stock/ETA derived deterministically in the
// adapters. `categories` map to platform coverage: quick-commerce platforms
// carry grocery/household/personal-care; Nykaa carries beauty; Myntra carries
// fashion; Amazon/Flipkart carry everything.
const PRODUCTS = [
  // Dairy & breakfast
  { id: 'p1001', name: 'Amul Taaza Toned Milk', brand: 'Amul', category: 'dairy', quantity: '500 ml', mrp: 29 },
  { id: 'p1002', name: 'Amul Gold Full Cream Milk', brand: 'Amul', category: 'dairy', quantity: '500 ml', mrp: 34 },
  { id: 'p1003', name: 'Nandini GoodLife Toned Milk', brand: 'Nandini', category: 'dairy', quantity: '1 L', mrp: 60 },
  { id: 'p1004', name: 'Mother Dairy Classic Curd', brand: 'Mother Dairy', category: 'dairy', quantity: '400 g', mrp: 50 },
  { id: 'p1005', name: 'Amul Salted Butter', brand: 'Amul', category: 'dairy', quantity: '100 g', mrp: 62 },
  { id: 'p1006', name: 'Epigamia Greek Yogurt Strawberry', brand: 'Epigamia', category: 'dairy', quantity: '85 g', mrp: 60 },
  { id: 'p1007', name: 'Kellogg\'s Corn Flakes Original', brand: 'Kellogg\'s', category: 'breakfast', quantity: '475 g', mrp: 215 },
  { id: 'p1008', name: 'Quaker Oats Pouch', brand: 'Quaker', category: 'breakfast', quantity: '1 kg', mrp: 212 },
  { id: 'p1009', name: 'English Oven Whole Wheat Bread', brand: 'English Oven', category: 'breakfast', quantity: '400 g', mrp: 55 },
  { id: 'p1010', name: 'Farm Fresh White Eggs', brand: 'Farm Made', category: 'dairy', quantity: '6 pcs', mrp: 60 },

  // Fruits & vegetables
  { id: 'p2001', name: 'Banana Robusta', brand: 'Fresho', category: 'fruits-vegetables', quantity: '500 g', mrp: 35 },
  { id: 'p2002', name: 'Onion', brand: 'Fresho', category: 'fruits-vegetables', quantity: '1 kg', mrp: 45 },
  { id: 'p2003', name: 'Tomato Hybrid', brand: 'Fresho', category: 'fruits-vegetables', quantity: '500 g', mrp: 30 },
  { id: 'p2004', name: 'Potato', brand: 'Fresho', category: 'fruits-vegetables', quantity: '1 kg', mrp: 40 },
  { id: 'p2005', name: 'Shimla Apple', brand: 'Fresho', category: 'fruits-vegetables', quantity: '4 pcs', mrp: 120 },
  { id: 'p2006', name: 'Coriander Bunch', brand: 'Fresho', category: 'fruits-vegetables', quantity: '100 g', mrp: 20 },

  // Snacks & beverages
  { id: 'p3001', name: 'Lay\'s India\'s Magic Masala', brand: 'Lay\'s', category: 'snacks', quantity: '48 g', mrp: 20 },
  { id: 'p3002', name: 'Haldiram\'s Aloo Bhujia', brand: 'Haldiram\'s', category: 'snacks', quantity: '400 g', mrp: 105 },
  { id: 'p3003', name: 'Britannia Good Day Cashew Cookies', brand: 'Britannia', category: 'snacks', quantity: '200 g', mrp: 45 },
  { id: 'p3004', name: 'Parle-G Gold Biscuits', brand: 'Parle', category: 'snacks', quantity: '500 g', mrp: 55 },
  { id: 'p3005', name: 'Maggi 2-Minute Masala Noodles', brand: 'Maggi', category: 'snacks', quantity: '280 g', mrp: 60 },
  { id: 'p3006', name: 'Coca-Cola Soft Drink', brand: 'Coca-Cola', category: 'beverages', quantity: '750 ml', mrp: 45 },
  { id: 'p3007', name: 'Thums Up Soft Drink', brand: 'Thums Up', category: 'beverages', quantity: '750 ml', mrp: 45 },
  { id: 'p3008', name: 'Real Mixed Fruit Juice', brand: 'Real', category: 'beverages', quantity: '1 L', mrp: 130 },
  { id: 'p3009', name: 'Tata Tea Premium', brand: 'Tata Tea', category: 'beverages', quantity: '500 g', mrp: 300 },
  { id: 'p3010', name: 'Nescafe Classic Instant Coffee', brand: 'Nescafe', category: 'beverages', quantity: '90 g', mrp: 335 },
  { id: 'p3011', name: 'Bisleri Packaged Drinking Water', brand: 'Bisleri', category: 'beverages', quantity: '1 L', mrp: 22 },

  // Staples
  { id: 'p4001', name: 'Aashirvaad Shudh Chakki Atta', brand: 'Aashirvaad', category: 'staples', quantity: '5 kg', mrp: 325 },
  { id: 'p4002', name: 'India Gate Basmati Rice Classic', brand: 'India Gate', category: 'staples', quantity: '1 kg', mrp: 205 },
  { id: 'p4003', name: 'Tata Salt Iodised', brand: 'Tata', category: 'staples', quantity: '1 kg', mrp: 30 },
  { id: 'p4004', name: 'Fortune Sunlite Refined Sunflower Oil', brand: 'Fortune', category: 'staples', quantity: '1 L', mrp: 165 },
  { id: 'p4005', name: 'Toor Dal Unpolished', brand: 'Tata Sampann', category: 'staples', quantity: '1 kg', mrp: 210 },
  { id: 'p4006', name: 'Sugar Sulphurless', brand: 'Madhur', category: 'staples', quantity: '1 kg', mrp: 55 },

  // Household & personal care
  { id: 'p5001', name: 'Surf Excel Matic Front Load Liquid', brand: 'Surf Excel', category: 'household', quantity: '1 L', mrp: 250 },
  { id: 'p5002', name: 'Vim Dishwash Liquid Lemon', brand: 'Vim', category: 'household', quantity: '750 ml', mrp: 199 },
  { id: 'p5003', name: 'Lizol Disinfectant Floor Cleaner Citrus', brand: 'Lizol', category: 'household', quantity: '975 ml', mrp: 250 },
  { id: 'p5004', name: 'Colgate MaxFresh Blue Gel Toothpaste', brand: 'Colgate', category: 'personal-care', quantity: '150 g', mrp: 112 },
  { id: 'p5005', name: 'Dove Cream Beauty Bathing Bar', brand: 'Dove', category: 'personal-care', quantity: '125 g', mrp: 80 },
  { id: 'p5006', name: 'Head & Shoulders Anti-Dandruff Shampoo', brand: 'Head & Shoulders', category: 'personal-care', quantity: '340 ml', mrp: 395 },
  { id: 'p5007', name: 'Dettol Original Handwash Refill', brand: 'Dettol', category: 'personal-care', quantity: '750 ml', mrp: 149 },
  { id: 'p5008', name: 'Whisper Ultra Clean XL+', brand: 'Whisper', category: 'personal-care', quantity: '30 pads', mrp: 399 },

  // Beauty (Nykaa + horizontals)
  { id: 'p6001', name: 'Maybelline New York Fit Me Foundation 128', brand: 'Maybelline', category: 'beauty', quantity: '30 ml', mrp: 549 },
  { id: 'p6002', name: 'Lakme 9to5 Primer + Matte Lipstick', brand: 'Lakme', category: 'beauty', quantity: '3.6 g', mrp: 550 },
  { id: 'p6003', name: 'Minimalist 2% Salicylic Acid Serum', brand: 'Minimalist', category: 'beauty', quantity: '30 ml', mrp: 549 },
  { id: 'p6004', name: 'Nivea Soft Light Moisturiser', brand: 'Nivea', category: 'beauty', quantity: '300 ml', mrp: 360 },

  // Fashion (Myntra + horizontals)
  { id: 'p7001', name: 'Roadster Men Pure Cotton T-shirt', brand: 'Roadster', category: 'fashion', quantity: '1 pc', mrp: 699 },
  { id: 'p7002', name: 'Levis 511 Slim Fit Jeans', brand: 'Levis', category: 'fashion', quantity: '1 pc', mrp: 2999 },
  { id: 'p7003', name: 'Puma Smashic Unisex Sneakers', brand: 'Puma', category: 'fashion', quantity: '1 pair', mrp: 4499 },

  // Electronics & general merchandise (Amazon / Flipkart / JioMart)
  { id: 'p8001', name: 'boAt Airdopes 141 TWS Earbuds', brand: 'boAt', category: 'electronics', quantity: '1 unit', mrp: 4490 },
  { id: 'p8002', name: 'Duracell AA Alkaline Batteries', brand: 'Duracell', category: 'electronics', quantity: '4 pcs', mrp: 250 },
  { id: 'p8003', name: 'Milton Thermosteel Flask', brand: 'Milton', category: 'home-kitchen', quantity: '1 L', mrp: 1245 }
];

const byId = new Map(PRODUCTS.map((p) => [p.id, p]));

function getProduct(id) {
  return byId.get(id) || null;
}

// Case-insensitive token match over name/brand/category.
function searchProducts(query) {
  const tokens = String(query).toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  return PRODUCTS.filter((p) => {
    const haystack = `${p.name} ${p.brand} ${p.category}`.toLowerCase();
    return tokens.every((t) => haystack.includes(t));
  });
}

module.exports = { PRODUCTS, getProduct, searchProducts };
