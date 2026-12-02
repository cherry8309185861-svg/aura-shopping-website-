const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Aura Market E-Commerce database...");

  // 1. AdminUser (for /admin/login)
  const adminUsername = process.env.ADMIN_USERNAME || "charan";
  const adminPassword = process.env.ADMIN_PASSWORD || "cherry@143";
  const adminHash = await bcrypt.hash(adminPassword, 12);
  await prisma.adminUser.deleteMany({ where: { username: { not: adminUsername } } });
  await prisma.adminUser.upsert({
    where: { username: adminUsername },
    update: { passwordHash: adminHash, name: "AURA Admin" },
    create: {
      username: adminUsername,
      passwordHash: adminHash,
      name: "AURA Admin",
      role: "ADMIN",
    },
  });

  // 2. RBAC Roles & Permissions
  const permissionDefs = [
    { code: "products:write", description: "Create, edit, import, and export products" },
    { code: "categories:write", description: "Manage store categories and brands" },
    { code: "inventory:write", description: "Adjust stock and inspect inventory ledger" },
    { code: "orders:manage", description: "Update order statuses and inspect orders" },
    { code: "payments:read", description: "View payment transactions" },
    { code: "refunds:process", description: "Approve and process order refunds" },
    { code: "deliveries:manage", description: "Manage shipments and delivery tracking" },
    { code: "coupons:manage", description: "Create and manage promotional coupons" },
    { code: "customers:manage", description: "Manage customer accounts and roles" },
    { code: "reviews:moderate", description: "Approve or hide product reviews" },
    { code: "support:manage", description: "Respond to and resolve customer support tickets" },
    { code: "banners:write", description: "Manage storefront banners and offers" },
    { code: "settings:write", description: "Modify store configuration" },
    { code: "analytics:read", description: "View dashboard analytics and revenue" },
    { code: "audit:read", description: "View security audit logs" },
    { code: "seller:products", description: "Manage seller product listings within capacity" },
    { code: "seller:orders", description: "Accept, reject, or pack incoming seller orders" },
  ];

  const permMap = {};
  for (const p of permissionDefs) {
    const rec = await prisma.permission.upsert({
      where: { code: p.code },
      update: { description: p.description },
      create: p,
    });
    permMap[p.code] = rec.id;
  }

  const roleDefs = [
    { name: "CUSTOMER", description: "Standard storefront customer", perms: [] },
    {
      name: "SELLER",
      description: "Verified marketplace seller",
      perms: ["seller:products", "seller:orders"],
    },
    {
      name: "SUPPORT_AGENT",
      description: "Customer support & review moderation",
      perms: ["orders:manage", "deliveries:manage", "reviews:moderate", "support:manage"],
    },
    {
      name: "CATALOG_MANAGER",
      description: "Product, category & inventory manager",
      perms: ["products:write", "categories:write", "inventory:write", "banners:write"],
    },
    {
      name: "ADMIN",
      description: "Full e-commerce administrator",
      perms: Object.keys(permMap),
    },
  ];

  const roleMap = {};
  for (const r of roleDefs) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: { name: r.name, description: r.description },
    });
    roleMap[r.name] = role.id;
    for (const pCode of r.perms) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permMap[pCode] } },
        update: {},
        create: { roleId: role.id, permissionId: permMap[pCode] },
      });
    }
  }

  // 3. Store Config
  await prisma.storeConfig.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      storeName: "AURA MARKET",
      currency: "INR",
      currencySymbol: "₹",
      freeShippingThreshold: 1999,
      standardShippingFee: 99,
      expressShippingFee: 249,
      defaultTaxRate: 18,
      codEnabled: true,
    },
  });

  // 4. Demo Customer & Admin User
  const customerPassHash = await bcrypt.hash("Customer@2026", 12);
  const demoCustomer = await prisma.user.upsert({
    where: { email: "customer@example.com" },
    update: {},
    create: {
      email: "customer@example.com",
      name: "Ananya Sharma",
      phone: "9876543210",
      passwordHash: customerPassHash,
      role: "CUSTOMER",
      roleId: roleMap["CUSTOMER"],
      isEmailVerified: true,
    },
  });

  await prisma.user.upsert({
    where: { email: "admin@AURA.example.com" },
    update: {},
    create: {
      email: "admin@AURA.example.com",
      name: "AURA Admin",
      phone: "9876543210",
      passwordHash: adminHash,
      role: "ADMIN",
      roleId: roleMap["ADMIN"],
      isEmailVerified: true,
    },
  });

  const sellerPassHash = await bcrypt.hash("Seller@2026", 12);
  const demoSellerUser = await prisma.user.upsert({
    where: { email: "seller@example.com" },
    update: {},
    create: {
      email: "seller@example.com",
      name: "Vikram Desai",
      phone: "9876501234",
      passwordHash: sellerPassHash,
      role: "SELLER",
      roleId: roleMap["SELLER"],
      isEmailVerified: true,
    },
  });

  const demoSeller = await prisma.sellerProfile.upsert({
    where: { userId: demoSellerUser.id },
    update: {},
    create: {
      userId: demoSellerUser.id,
      storeName: "AURA Official Flagship",
      slug: "AURA-official-flagship",
      description: "Curated flagship electronics, fashion, and lifestyle essentials.",
      maxProducts: 25,
      isVerified: true,
      isActive: true,
    },
  });

  await prisma.address.upsert({
    where: { id: "addr-demo-1" },
    update: {},
    create: {
      id: "addr-demo-1",
      userId: demoCustomer.id,
      label: "Home",
      fullName: "Ananya Sharma",
      phone: "9876543210",
      line1: "42 Indiranagar 100 Feet Road",
      line2: "Near Metro Station",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560038",
      country: "India",
      isDefaultShipping: true,
      isDefaultBilling: true,
    },
  });

  // 5. Categories & Subcategories
  const parentCategories = [
    {
      id: "cat-electronics",
      name: "Electronics & Audio",
      slug: "electronics-audio",
      description: "Flagship headphones, smartwatches, keyboards, and everyday tech.",
      image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=85",
      order: 1,
    },
    {
      id: "cat-fashion",
      name: "Fashion & Apparel",
      slug: "fashion-apparel",
      description: "Tailored outerwear, minimalist sneakers, and breathable essentials.",
      image: "https://images.unsplash.com/photo-1483985988635-767283938640?auto=format&fit=crop&w=900&q=85",
      order: 2,
    },
    {
      id: "cat-home",
      name: "Home & Living",
      slug: "home-living",
      description: "Architectural lighting, artisan ceramics, and luxury bedding.",
      image: "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=900&q=85",
      order: 3,
    },
    {
      id: "cat-accessories",
      name: "Watches & Bags",
      slug: "watches-bags",
      description: "Chronograph timepieces, leather weekenders, and everyday carry.",
      image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=85",
      order: 4,
    },
    {
      id: "cat-beauty",
      name: "Beauty & Wellness",
      slug: "beauty-wellness",
      description: "Clean botanical skincare, serums, and aromatic diffusers.",
      image: "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=900&q=85",
      order: 5,
    },
  ];

  for (const c of parentCategories) {
    await prisma.storeCategory.upsert({ where: { slug: c.slug }, update: c, create: c });
  }

  const subCategories = [
    {
      id: "cat-elec-audio",
      name: "Headphones & Speakers",
      slug: "headphones-speakers",
      description: "Wireless ANC headphones and studio monitors.",
      parentId: "cat-electronics",
      order: 1,
    },
    {
      id: "cat-elec-wearables",
      name: "Wearables & Desk",
      slug: "wearables-desk",
      description: "Smartwatches and mechanical keyboards.",
      parentId: "cat-electronics",
      order: 2,
    },
    {
      id: "cat-fashion-shoes",
      name: "Footwear",
      slug: "footwear",
      description: "Minimalist leather sneakers and loafers.",
      parentId: "cat-fashion",
      order: 1,
    },
    {
      id: "cat-fashion-outer",
      name: "Outerwear & Shirts",
      slug: "outerwear-shirts",
      description: "Coats, jackets, and tailored linen.",
      parentId: "cat-fashion",
      order: 2,
    },
  ];

  for (const sc of subCategories) {
    await prisma.storeCategory.upsert({ where: { slug: sc.slug }, update: sc, create: sc });
  }

  // 6. Brands
  const brands = [
    { id: "br-soundcore", name: "Acoustic Lab", slug: "acoustic-lab", description: "Reference wireless audio & acoustic engineering." },
    { id: "br-nordic", name: "Nordic Craft", slug: "nordic-craft", description: "Minimalist apparel, leather goods, and footwear." },
    { id: "br-lumina", name: "Lumina Home", slug: "lumina-home", description: "Architectural lighting and ceramic tableware." },
    { id: "br-chronos", name: "Chronos Guild", slug: "chronos-guild", description: "Precision sapphire-glass timepieces." },
    { id: "br-botanica", name: "Pure Botanica", slug: "pure-botanica", description: "Dermatologist-tested botanical skincare." },
  ];

  for (const b of brands) {
    await prisma.brand.upsert({ where: { slug: b.slug }, update: b, create: b });
  }

  // 7. Sample Product Catalogue (Clearly labelled sample dataset)
  const products = [
    {
      id: "prod-1",
      name: "Studio ANC Wireless Headphones (Sample)",
      slug: "studio-anc-wireless-headphones",
      sku: "AM-AUD-101",
      shortDesc: "40mm planar drivers, hybrid active noise cancellation, and 45-hour USB-C battery.",
      description:
        "Engineered for deep focus and reference-grade listening. Features adaptive noise cancellation, multipoint Bluetooth 5.3, memory-foam lambskin earcups, and lossless USB-C DAC audio mode.",
      specifications: JSON.stringify({
        Drivers: "40mm Custom Dynamic",
        Battery: "45 Hours (ANC On)",
        Connectivity: "Bluetooth 5.3 + USB-C + 3.5mm",
        Weight: "254g",
      }),
      price: 12999,
      compareAtPrice: 16999,
      taxRate: 18,
      stock: 28,
      categoryId: "cat-elec-audio",
      brandId: "br-soundcore",
      isFeatured: true,
      isBestSeller: true,
      isTrending: true,
      isSpecialOffer: true,
      ratingAvg: 4.9,
      reviewCount: 2,
      salesCount: 184,
      tags: "headphones,wireless,anc,audio,electronics",
      images: [
        { url: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1000&q=85", altText: "Wireless Headphones", isPrimary: true },
        { url: "https://images.unsplash.com/photo-1484704849700-f032a568e944?auto=format&fit=crop&w=1000&q=85", altText: "Headphones Side View", isPrimary: false },
      ],
      variants: [
        { sku: "AM-AUD-101-BLK", name: "Matte Obsidian", color: "Matte Obsidian", colorHex: "#18181B", price: 12999, compareAtPrice: 16999, stock: 2 },
        { sku: "AM-AUD-101-SLV", name: "Champagne Silver", color: "Champagne Silver", colorHex: "#D6D3D1", price: 13499, compareAtPrice: 16999, stock: 2 },
      ],
    },
    {
      id: "prod-2",
      name: "Apex AMOLED Smart Fitness Watch",
      slug: "apex-amoled-smart-fitness-watch",
      sku: "AM-WRB-102",
      shortDesc: "1.43-inch sapphire AMOLED display, dual-band GPS, and 14-day battery endurance.",
      description:
        "Precision health and workout companion crafted in aerospace titanium. Tracks heart rate variability, sleep stages, SpO2, and 100+ sport modes with 5ATM water resistance.",
      specifications: JSON.stringify({
        Display: "1.43\" 466x466 Sapphire AMOLED",
        Case: "Grade 5 Titanium Alloy",
        WaterResistance: "5ATM (50m)",
        Battery: "Up to 14 Days",
      }),
      price: 18499,
      compareAtPrice: 22999,
      taxRate: 18,
      stock: 19,
      categoryId: "cat-elec-wearables",
      brandId: "br-chronos",
      isFeatured: true,
      isTrending: true,
      isNewArrival: true,
      ratingAvg: 4.8,
      reviewCount: 1,
      salesCount: 92,
      tags: "smartwatch,fitness,wearable,gps",
      images: [
        { url: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1000&q=85", altText: "Smart Watch", isPrimary: true },
      ],
      variants: [
        { sku: "AM-WRB-102-44-BLK", name: "44mm • Midnight Fluoroelastomer", size: "44mm", color: "Midnight", colorHex: "#111827", price: 18499, compareAtPrice: 22999, stock: 2 },
        { sku: "AM-WRB-102-44-TAN", name: "44mm • Saddle Leather Strap", size: "44mm", color: "Saddle Tan", colorHex: "#92400E", price: 19999, compareAtPrice: 24999, stock: 1 },
      ],
    },
    {
      id: "prod-3",
      name: "Minimalist Full-Grain Leather Sneakers",
      slug: "minimalist-full-grain-leather-sneakers",
      sku: "AM-FSH-201",
      shortDesc: "Hand-stitched Italian calfskin upper with natural Margom rubber cupsole.",
      description:
        "Timeless low-top silhouette built for all-day comfort. Features vegetable-tanned leather lining, cushioned OrthoLite footbed, and waxed cotton laces.",
      specifications: JSON.stringify({
        Upper: "Full-Grain Calfskin Leather",
        Sole: "Stitched Natural Rubber Cupsole",
        Lining: "Breathable Vegetable-Tanned Leather",
      }),
      price: 5499,
      compareAtPrice: 7499,
      taxRate: 12,
      stock: 40,
      categoryId: "cat-fashion-shoes",
      brandId: "br-nordic",
      isFeatured: true,
      isBestSeller: true,
      ratingAvg: 4.9,
      reviewCount: 1,
      salesCount: 215,
      tags: "sneakers,shoes,leather,fashion",
      images: [
        { url: "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=1000&q=85", altText: "Minimalist Leather Sneakers", isPrimary: true },
      ],
      variants: [
        { sku: "AM-FSH-201-UK8-WHT", name: "UK 8 • Chalk White", size: "UK 8", color: "Chalk White", colorHex: "#F5F5F4", price: 5499, compareAtPrice: 7499, stock: 14 },
        { sku: "AM-FSH-201-UK9-WHT", name: "UK 9 • Chalk White", size: "UK 9", color: "Chalk White", colorHex: "#F5F5F4", price: 5499, compareAtPrice: 7499, stock: 14 },
        { sku: "AM-FSH-201-UK9-BLK", name: "UK 9 • Triple Black", size: "UK 9", color: "Triple Black", colorHex: "#18181B", price: 5499, compareAtPrice: 7499, stock: 12 },
      ],
    },
    {
      id: "prod-4",
      name: "Tailored Merino Wool Blend Overcoat",
      slug: "tailored-merino-wool-overcoat",
      sku: "AM-FSH-202",
      shortDesc: "Structured double-breasted overcoat in brushed merino wool and recycled cashmere.",
      description:
        "Refined cold-weather layering with horn buttons, satin-lined sleeves, and deep welt pockets for effortless everyday elegance.",
      specifications: JSON.stringify({
        Fabric: "80% Merino Wool, 20% Recycled Cashmere",
        Fit: "Relaxed Tailored",
        Care: "Dry Clean Only",
      }),
      price: 8999,
      compareAtPrice: 11999,
      taxRate: 12,
      stock: 22,
      categoryId: "cat-fashion-outer",
      brandId: "br-nordic",
      isNewArrival: true,
      isSpecialOffer: true,
      ratingAvg: 4.8,
      reviewCount: 0,
      salesCount: 64,
      tags: "coat,wool,fashion,winter",
      images: [
        { url: "https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=1000&q=85", altText: "Merino Wool Overcoat", isPrimary: true },
      ],
      variants: [
        { sku: "AM-FSH-202-M-CAM", name: "Medium • Warm Camel", size: "M", color: "Warm Camel", colorHex: "#C19A6B", price: 8999, compareAtPrice: 11999, stock: 12 },
        { sku: "AM-FSH-202-L-CHR", name: "Large • Charcoal", size: "L", color: "Charcoal", colorHex: "#374151", price: 8999, compareAtPrice: 11999, stock: 10 },
      ],
    },
    {
      id: "prod-5",
      name: "Architectural Brass & Opal Desk Lamp",
      slug: "architectural-brass-opal-desk-lamp",
      sku: "AM-HOM-301",
      shortDesc: "Dimmable 2700K–4000K touch lamp with hand-blown opal glass shade and solid brass stem.",
      description:
        "Warm, glare-free ambient illumination for study desks and bedside tables. Includes stepless touch dimmer and weighted marble base.",
      specifications: JSON.stringify({
        Materials: "Brushed Brass, Hand-Blown Opal Glass, Marble",
        LightSource: "Integrated 10W CRI 95+ LED",
        Dimensions: "42cm H × 22cm D",
      }),
      price: 4299,
      compareAtPrice: 5499,
      taxRate: 18,
      stock: 30,
      categoryId: "cat-home",
      brandId: "br-lumina",
      isFeatured: true,
      isTrending: true,
      ratingAvg: 4.9,
      reviewCount: 1,
      salesCount: 118,
      tags: "lamp,lighting,home,decor",
      images: [
        { url: "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=1000&q=85", altText: "Architectural Desk Lamp", isPrimary: true },
      ],
      variants: [],
    },
    {
      id: "prod-6",
      name: "Artisan Ceramic Pour-Over Coffee Set",
      slug: "artisan-ceramic-pour-over-coffee-set",
      sku: "AM-HOM-302",
      shortDesc: "Matte stoneware dripper, 600ml server, and two double-wall tasting cups.",
      description:
        "Wheel-thrown stoneware engineered for optimal thermal stability during morning pour-over brewing. Dishwasher safe and lead-free mineral glaze.",
      specifications: JSON.stringify({
        Capacity: "600ml Server + 2 × 220ml Cups",
        Material: "High-Fired Matte Stoneware",
        Filters: "Compatible with V60 02 Paper Filters",
      }),
      price: 2499,
      compareAtPrice: 3199,
      taxRate: 12,
      stock: 36,
      categoryId: "cat-home",
      brandId: "br-lumina",
      isBestSeller: true,
      isSpecialOffer: true,
      ratingAvg: 4.9,
      reviewCount: 0,
      salesCount: 147,
      tags: "coffee,ceramic,kitchen,home",
      images: [
        { url: "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=1000&q=85", altText: "Ceramic Coffee Set", isPrimary: true },
      ],
      variants: [
        { sku: "AM-HOM-302-OBS", name: "Matte Slate", color: "Matte Slate", colorHex: "#27272A", price: 2499, compareAtPrice: 3199, stock: 20 },
        { sku: "AM-HOM-302-SND", name: "Warm Sand", color: "Warm Sand", colorHex: "#D6CFC2", price: 2499, compareAtPrice: 3199, stock: 16 },
      ],
    },
    {
      id: "prod-7",
      name: "Chronograph Sapphire Dress Watch",
      slug: "chronograph-sapphire-dress-watch",
      sku: "AM-ACC-401",
      shortDesc: "316L stainless steel 40mm case, anti-reflective sapphire crystal, and Japanese quartz.",
      description:
        "Balanced proportions with sunray dial, quick-release Italian leather strap, and 50m water resistance.",
      specifications: JSON.stringify({
        Case: "40mm 316L Stainless Steel",
        Crystal: "Scratch-Resistant Sapphire",
        Movement: "Miyota OS20 Chronograph",
      }),
      price: 11499,
      compareAtPrice: 14999,
      taxRate: 18,
      stock: 15,
      categoryId: "cat-accessories",
      brandId: "br-chronos",
      isFeatured: true,
      isBestSeller: true,
      ratingAvg: 5.0,
      reviewCount: 0,
      salesCount: 73,
      tags: "watch,chronograph,accessories,gift",
      images: [
        { url: "https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=1000&q=85", altText: "Chronograph Watch", isPrimary: true },
      ],
      variants: [],
    },
    {
      id: "prod-8",
      name: "Full-Grain Leather Weekender Duffel",
      slug: "full-grain-leather-weekender-duffel",
      sku: "AM-ACC-402",
      shortDesc: "Cabin-compliant 42L travel duffel with brass YKK zippers and padded 16-inch laptop sleeve.",
      description:
        "Built for 3-day getaways and business travel. Develops a rich patina over time while keeping essentials organized with dedicated shoe and tech compartments.",
      specifications: JSON.stringify({
        Capacity: "42 Liters (Cabin Approved)",
        Material: "Oil-Tanned Full-Grain Leather",
        Hardware: "Solid Antique Brass YKK Zippers",
      }),
      price: 7999,
      compareAtPrice: 9999,
      taxRate: 18,
      stock: 14,
      categoryId: "cat-accessories",
      brandId: "br-nordic",
      isNewArrival: true,
      isTrending: true,
      ratingAvg: 4.8,
      reviewCount: 0,
      salesCount: 51,
      tags: "bag,duffel,leather,travel",
      images: [
        { url: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=1000&q=85", altText: "Leather Travel Bag", isPrimary: true },
      ],
      variants: [],
    },
    {
      id: "prod-9",
      name: "Botanical Vitamin C & Hyaluronic Glow Kit",
      slug: "botanical-vitamin-c-glow-kit",
      sku: "AM-BTY-501",
      shortDesc: "15% stabilized Vitamin C serum, multi-weight hyaluronic booster, and ceramide cream.",
      description:
        "Clean, fragrance-free 3-step daily brightening ritual formulated for radiant, hydrated skin across all climates.",
      specifications: JSON.stringify({
        Includes: "30ml Vitamin C + 30ml Hyaluronic + 50ml Ceramide Cream",
        Formulation: "Vegan, Cruelty-Free, Paraben-Free",
      }),
      price: 1899,
      compareAtPrice: 2499,
      taxRate: 18,
      stock: 55,
      categoryId: "cat-beauty",
      brandId: "br-botanica",
      isBestSeller: true,
      isSpecialOffer: true,
      ratingAvg: 4.9,
      reviewCount: 0,
      salesCount: 230,
      tags: "skincare,serum,beauty,wellness",
      images: [
        { url: "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=1000&q=85", altText: "Botanical Skincare Kit", isPrimary: true },
      ],
      variants: [],
    },
    {
      id: "prod-10",
      name: "Wireless Mechanical Aluminum Keyboard",
      slug: "wireless-mechanical-aluminum-keyboard",
      sku: "AM-WRB-105",
      shortDesc: "75% CNC aluminum hot-swappable gasket keyboard with PBT keycaps and RGB backlight.",
      description:
        "Tri-mode connectivity (2.4GHz, Bluetooth 5.1, USB-C) with factory-lubed tactile switches and Mac/Windows dual layout.",
      specifications: JSON.stringify({
        Layout: "75% Compact (84 Keys)",
        Chassis: "CNC Anodized Aluminum",
        Switches: "Hot-Swappable Tactile Brown",
      }),
      price: 8499,
      compareAtPrice: 10499,
      taxRate: 18,
      stock: 21,
      categoryId: "cat-elec-wearables",
      brandId: "br-soundcore",
      isTrending: true,
      isNewArrival: true,
      ratingAvg: 4.9,
      reviewCount: 0,
      salesCount: 88,
      tags: "keyboard,mechanical,wireless,desk",
      images: [
        { url: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=1000&q=85", altText: "Mechanical Keyboard", isPrimary: true },
      ],
      variants: [],
    },
    {
      id: "prod-11",
      name: "500-Thread-Count Egyptian Cotton Bedding Set",
      slug: "egyptian-cotton-bedding-set",
      sku: "AM-HOM-305",
      shortDesc: "4-piece Queen/King sateen weave sheet set with breathable hotel-grade finish.",
      description:
        "Long-staple Giza cotton woven for silky softness that gets even smoother with every wash.",
      specifications: JSON.stringify({
        Weave: "500TC Sateen Long-Staple Cotton",
        Pieces: "1 Fitted Sheet, 1 Flat Sheet, 2 Pillowcases",
      }),
      price: 4999,
      compareAtPrice: 6499,
      taxRate: 12,
      stock: 25,
      categoryId: "cat-home",
      brandId: "br-lumina",
      isSpecialOffer: true,
      ratingAvg: 4.8,
      reviewCount: 0,
      salesCount: 95,
      tags: "bedding,cotton,home,bedroom",
      images: [
        { url: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1000&q=85", altText: "Luxury Cotton Bedding", isPrimary: true },
      ],
      variants: [],
    },
    {
      id: "prod-12",
      name: "Aura Market Digital Gift Card",
      slug: "aura-market-digital-gift-card",
      sku: "AM-GFT-901",
      shortDesc: "Instant digital store credit delivered via email, valid for 12 months on all items.",
      description:
        "Let them choose exactly what they love across Electronics, Fashion, Home, and Beauty with zero expiry fees for 12 months.",
      specifications: JSON.stringify({
        Delivery: "Instant Digital Code",
        Validity: "12 Months",
      }),
      price: 2500,
      compareAtPrice: null,
      taxRate: 0,
      stock: 200,
      categoryId: "cat-accessories",
      brandId: "br-nordic",
      isDigital: true,
      isFeatured: true,
      ratingAvg: 5.0,
      reviewCount: 0,
      salesCount: 160,
      tags: "gift,voucher,digital",
      images: [
        { url: "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=1000&q=85", altText: "Digital Gift Card", isPrimary: true },
      ],
      variants: [],
    },
  ];

  for (const prod of products) {
    const { images, variants, ...prodData } = prod;
    const prodWithSeller = {
      ...prodData,
      sellerId: demoSeller.id,
      stock: prodData.id === "prod-1" ? 4 : prodData.id === "prod-2" ? 3 : prodData.stock,
    };
    await prisma.product.upsert({
      where: { slug: prodData.slug },
      update: prodWithSeller,
      create: prodWithSeller,
    });

    await prisma.productImage.deleteMany({ where: { productId: prodData.id } });
    for (let i = 0; i < images.length; i++) {
      await prisma.productImage.create({
        data: {
          productId: prodData.id,
          url: images[i].url,
          altText: images[i].altText,
          isPrimary: Boolean(images[i].isPrimary),
          order: i + 1,
        },
      });
    }

    for (const v of variants) {
      await prisma.productVariant.upsert({
        where: { sku: v.sku },
        update: {
          productId: prodData.id,
          name: v.name,
          size: v.size || null,
          color: v.color || null,
          colorHex: v.colorHex || null,
          price: v.price,
          compareAtPrice: v.compareAtPrice || null,
          stock: v.stock,
        },
        create: {
          productId: prodData.id,
          sku: v.sku,
          name: v.name,
          size: v.size || null,
          color: v.color || null,
          colorHex: v.colorHex || null,
          price: v.price,
          compareAtPrice: v.compareAtPrice || null,
          stock: v.stock,
        },
      });
    }
  }

  // 8. Coupons (Keep PALLAVI10? No, clean brand coupons!)
  const coupons = [
    {
      code: "AURA10",
      description: "10% off storewide on orders above ₹1,500 (max ₹2,000 off)",
      discountType: "PERCENT",
      discountValue: 10,
      minOrderAmount: 1500,
      maxDiscount: 2000,
      usageLimit: 500,
      isActive: true,
    },
    {
      code: "LUXURY500",
      description: "Flat ₹500 off on orders above ₹4,000",
      discountType: "FIXED",
      discountValue: 500,
      minOrderAmount: 4000,
      usageLimit: 200,
      isActive: true,
    },
    {
      code: "WELCOME15",
      description: "15% welcome offer up to ₹1,000 on your first order",
      discountType: "PERCENT",
      discountValue: 15,
      minOrderAmount: 999,
      maxDiscount: 1000,
      usageLimit: 1000,
      isActive: true,
    },
  ];

  for (const c of coupons) {
    await prisma.coupon.upsert({ where: { code: c.code }, update: c, create: c });
  }

  // 9. Banners
  const banners = [
    {
      id: "ban-1",
      title: "Curated Everyday Luxury, Delivered Nationwide",
      subtitle: "Explore flagship wireless audio, tailored apparel, architectural lighting, and fine accessories with insured pan-India shipping.",
      badgeText: "SEASON COLLECTION 2026",
      ctaText: "Shop Collection",
      ctaLink: "/shop",
      imageUrl: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1600&q=85",
      placement: "PROMO",
      isActive: true,
      order: 1,
    },
  ];

  for (const b of banners) {
    await prisma.banner.upsert({ where: { id: b.id }, update: b, create: b });
  }

  // 10. Reviews
  const reviews = [
    {
      id: "rev-1",
      productId: "prod-1",
      userId: demoCustomer.id,
      authorName: "Ananya Sharma",
      rating: 5,
      title: "Crisp soundstage and incredible ANC",
      comment: "Wore these on a 4-hour flight and the noise cancellation plus comfort were outstanding.",
      isVerifiedPurchase: true,
      isApproved: true,
    },
    {
      id: "rev-2",
      productId: "prod-3",
      authorName: "Rohan Mehta",
      rating: 5,
      title: "Supple leather right out of the box",
      comment: "Clean minimalist look that pairs effortlessly with chinos and denim.",
      isVerifiedPurchase: true,
      isApproved: true,
    },
  ];

  for (const r of reviews) {
    await prisma.productReview.upsert({ where: { id: r.id }, update: r, create: r });
  }

  // 11. Sample Order, Shipment & Support Ticket
  const existingOrder = await prisma.order.findUnique({ where: { orderNumber: "ORD-2026-1001" } });
  if (!existingOrder) {
    const order = await prisma.order.create({
      data: {
        orderNumber: "ORD-2026-1001",
        idempotencyKey: "seed-ord-2026-1001",
        userId: demoCustomer.id,
        customerEmail: demoCustomer.email,
        customerName: demoCustomer.name,
        customerPhone: "9876543210",
        shippingAddressJson: JSON.stringify({
          label: "Home",
          fullName: "Ananya Sharma",
          phone: "9876543210",
          line1: "42 Indiranagar 100 Feet Road",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560038",
          country: "India",
        }),
        billingAddressJson: JSON.stringify({
          label: "Home",
          fullName: "Ananya Sharma",
          phone: "9876543210",
          line1: "42 Indiranagar 100 Feet Road",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560038",
          country: "India",
        }),
        shippingMethod: "STANDARD",
        paymentMethod: "COD",
        status: "DISPATCHED",
        paymentStatus: "PENDING",
        subtotal: 12999,
        discountAmount: 0,
        taxAmount: 2339.82,
        shippingAmount: 0,
        totalAmount: 15338.82,
        items: {
          create: [
            {
              productId: "prod-1",
              productName: "Studio ANC Wireless Headphones (Sample)",
              variantName: "Matte Obsidian",
              sku: "AM-AUD-101-BLK",
              image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1000&q=85",
              unitPrice: 12999,
              taxRate: 18,
              taxAmount: 2339.82,
              quantity: 1,
              totalPrice: 15338.82,
            },
          ],
        },
        payments: {
          create: {
            gateway: "COD",
            method: "COD",
            amount: 15338.82,
            currency: "INR",
            status: "CREATED",
            isSandbox: true,
          },
        },
        shipment: {
          create: {
            trackingId: "TRK-AURA-2026-1001",
            carrier: "Development Mode (Manual Fulfillment)",
            status: "IN_TRANSIT",
            isLiveCarrier: false,
            estimatedDelivery: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
            events: {
              create: [
                {
                  status: "ORDER_PLACED",
                  location: "Central Fulfillment Warehouse",
                  description: "Order received and confirmed.",
                  source: "ADMIN_MANUAL",
                },
                {
                  status: "PACKED",
                  location: "Central Fulfillment Warehouse",
                  description: "Quality inspection and protective packaging completed.",
                  source: "ADMIN_MANUAL",
                },
                {
                  status: "DISPATCHED",
                  location: "Bengaluru Regional Hub",
                  description: "Shipment dispatched toward destination.",
                  source: "ADMIN_MANUAL",
                },
              ],
            },
          },
        },
      },
    });

    await prisma.supportTicket.create({
      data: {
        ticketNumber: "TKT-2026-1001",
        userId: demoCustomer.id,
        orderId: order.id,
        name: demoCustomer.name,
        email: demoCustomer.email,
        phone: "9876543210",
        category: "ORDER_ISSUE",
        priority: "MEDIUM",
        status: "IN_PROGRESS",
        subject: "Delivery time slot request for Order ORD-2026-1001",
        messages: {
          create: [
            {
              senderType: "CUSTOMER",
              senderName: demoCustomer.name,
              message: "Could the courier call 15 minutes before arrival?",
            },
            {
              senderType: "ADMIN",
              senderName: "Aura Market Support",
              message: "Noted! We have added a pre-delivery call instruction on your shipment.",
            },
          ],
        },
      },
    });
  }

  console.log("✔ Aura Market database seeded successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
