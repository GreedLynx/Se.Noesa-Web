// Uji kontrak JavaScript tanpa dependensi browser tambahan.
const fs = require("node:fs"),
  vm = require("node:vm"),
  assert = require("node:assert/strict");
(async () => {
  for (const [file, option] of [
    ["public/admin/assets/admin.js", "options"],
    ["public/assets/js/app.js", "opt"],
  ]) {
    const source = fs.readFileSync(file, "utf8");
    const start = source.indexOf("const csrfToken = () =>"),
      end = source.indexOf("\nfunction toast(", start);
    assert.notEqual(start, -1, "csrfToken helper exists in " + file);
    assert.notEqual(end, -1, "toast boundary exists in " + file);
    let requested;
    const context = {
      URL,
      FormData,
      location: {},
      page: "products",
      appPrefix: "../",
      $: () => ({ value: "2030-01-11" }),
      // Meta tag CSRF seperti layout asli (D1).
      document: {
        querySelector: (selector) =>
          selector === 'meta[name="csrf-token"]' ? { content: "quota-ui-test" } : null,
      },
      fetch: async (url) => {
        requested = url;
        return { status: 200, ok: true, json: async () => ({}) };
      },
    };
    vm.createContext(context);
    vm.runInContext(source.slice(start, end), context);
    await context.api("api/products.php?q=menu");
    assert.equal(
      new URL(requested, "http://localhost/").searchParams.get("tgl_kirim"),
      "2030-01-11",
    );
    await context.api("api/products.php", {
      method: "POST",
      body: { nama: "Menu" },
    });
    assert.equal(requested, "api/products.php");
    console.log(
      "PASS: " +
        file +
        " mengirim tanggal pada laporan GET dan mempertahankan POST",
    );
  }
  const adminSource = fs.readFileSync("public/admin/assets/admin.js", "utf8");
  const adminElements = {};
  const adminElement = () => ({
    value: "",
    innerHTML: "",
    hidden: false,
    textContent: "",
    classList: { remove() {}, add() {}, toggle() {} },
    querySelectorAll: () => [],
    addEventListener() {},
    showModal() {},
    close() {},
    reset() {},
  });
  const fields = {};
  for (const name of [
    "id",
    "kode",
    "nama",
    "kategori",
    "harga",
    "min_pesan",
    "kuota_default",
    "gambar",
    "gambar_file",
  ])
    fields[name] = adminElement();
  adminElements["#product-form"] = Object.assign(adminElement(), {
    elements: fields,
  });
  adminElements["#quota-date"] = Object.assign(adminElement(), {
    value: "2030-11-20",
  });
  const adminContext = {
    console,
    window: {},
    FormData,
    URL,
    setTimeout: () => {},
    clearTimeout() {},
    document: {
      querySelector: (s) => (adminElements[s] ??= adminElement()),
      querySelectorAll: () => [],
    },
  };
  vm.createContext(adminContext);
  vm.runInContext(
    adminSource.slice(0, adminSource.lastIndexOf("\nshell();")),
    adminContext,
  );
  vm.runInContext(
    "api=async()=>({items:[]});refreshProducts=()=>{};loadKuotaHarian=async()=>{};toast=()=>{};confirmDialog=async()=>true;",
    adminContext,
  );
  adminContext.editProduct({
    id: 1,
    kode: "A",
    nama: "Menu",
    kategori: "makanan",
    harga: 10000,
    min_pesan: 4,
    kuota_default: 60,
    kuota: 30,
  });
  assert.equal(fields.kuota_default.value, 60);
  adminContext.editProduct({
    id: 1,
    kode: "A",
    nama: "Menu",
    kategori: "makanan",
    harga: 10000,
    min_pesan: 4,
    kuota_default: 0,
    kuota: 30,
  });
  assert.equal(fields.kuota_default.value, 0);
  adminContext.editProduct(null);
  assert.equal(fields.kuota_default.value, 50);
  adminContext.productsPage();
  adminElements["#kuota-nilai"] ??= adminElement();
  fields.id.value = "1";
  adminElements["#kuota-tanggal"].value = "2030-11-20";
  adminElements["#kuota-tanggal-selesai"].value = "2030-11-25";
  adminElements["#kuota-nilai"].value = "0";
  vm.runInContext(
    "api=async(url,options)=>{globalThis.sent=options.body;return {ok:true}}",
    adminContext,
  );
  await adminElements["#kuota-add"].onclick();
  assert.equal(adminContext.sent.tanggal_mulai, "2030-11-20");
  assert.equal(adminContext.sent.tanggal_selesai, "2030-11-25");
  assert.equal(adminContext.sent.kuota, 0);
  await adminElements["#kuota-reset"].onclick();
  assert.equal(adminContext.sent.action, "reset");
  console.log(
    "PASS: Form Admin memakai default, mempertahankan nilai nol, dan mengirim save/reset rentang",
  );
  const elements = {};
  let testCard;
  // Membuat elemen DOM tiruan dengan properti yang dibutuhkan uji UI kuota.
  function element() {
    return {
      value: "",
      innerHTML: "",
      hidden: false,
      textContent: "",
      dataset: {},
      classList: { remove() {}, add() {}, toggle() {} },
      dataset: {},
      querySelectorAll: () => [],
    };
  }
  const context = {
    FormData,
    URL,
    setTimeout: () => {},
    document: {
      body: { dataset: { page: "test" }, classList: { toggle() {} } },
      addEventListener() {},
      getElementById() { return null; },
      querySelector: (s) => (elements[s] ??= element()),
      querySelectorAll: (s) => (s === "[data-product]" && testCard ? [testCard] : []),
    },
    window: { snoesaContact: { adminWhatsapp: "" } },
    requestAnimationFrame: (fn) => fn(),
  };
  vm.createContext(context);
  vm.runInContext(
    fs.readFileSync("public/pelanggan/assets/customer.js", "utf8"),
    context,
  );
  elements["#catalog-delivery-date"] = Object.assign(element(), {
    value: "2030-01-11",
  });
  elements["#catalog-search"] = element();
  vm.runInContext(
    "cart={1:4};productCache={1:{id:1,nama:'Menu A',harga:10000,sisa:20}};api=async()=>({items:[],tanggal:'2030-01-11',kitchenRemaining:0,schedule:null});",
    context,
  );
  await context.loadCatalog();
  assert.equal(vm.runInContext("productCache[1].sisa", context), 0);
  assert.equal(vm.runInContext("cart[1]", context), 4);
  assert.equal(vm.runInContext("cartTotals().total", context), 40000);
  assert.equal(elements["#delivery-hint"].hidden, true);
  assert.equal(elements["#daily-quota-hint"].hidden, true);
  assert.equal(elements["#quota-full-hint"].hidden, true);
  vm.runInContext("api=async()=>({items:[],tanggal:'2030-01-11',tanggal_libur:true,dailyStatus:'closed',habis:[],schedule:null})", context);
  await context.loadCatalog();
  assert.equal(elements["#delivery-hint"].hidden, false);
  assert.equal(elements["#daily-quota-hint"].hidden, true);
  vm.runInContext("api=async()=>({items:[],tanggal:'2030-01-11',dailyStatus:'nearly_full',dailyCapacity:50,dailyUsed:45,dailyRemaining:5,habis:[{nama:'Menu A'}],schedule:null})", context);
  await context.loadCatalog();
  assert.equal(elements["#delivery-hint"].hidden, true);
  assert.equal(elements["#daily-quota-hint"].hidden, false);
  assert.equal(elements["#quota-full-hint"].hidden, false);
  testCard = { dataset: { product: '1' } };
  vm.runInContext("api=async()=>({items:[{id:1,nama:'Menu A',kode:'A',kategori:'makanan',min_pesan:10,kuota:50,sisa:0,stok_status:'full',available:false,harga:10000,gambar:''}],tanggal:'2030-01-11',habis:[{nama:'Menu A'}],schedule:null})", context);
  await context.loadCatalog();
  assert.match(elements["#menu-grid"].innerHTML, /Sisa kuota: 0 porsi/);
  assert.match(elements["#menu-grid"].innerHTML, /class="menu-warning"/);
  assert.match(elements["#menu-grid"].innerHTML, /class="menu-warning">Stok habis<\/span><div class="menu-photo">/);
  assert.doesNotMatch(elements["#menu-grid"].innerHTML, /role="img"/);
  assert.match(elements["#menu-grid"].innerHTML, /class="menu-add"[^>]* disabled/);
  assert.match(elements["#menu-grid"].innerHTML, /data-product="1" role="button" tabindex="0" aria-label="[^"]+" style="--i:0"/);
  vm.runInContext("showProduct = p => { globalThis.openedProduct = p.id; }", context);
  testCard.onkeydown({ key: 'Enter', preventDefault() {} });
  assert.equal(context.openedProduct, 1);
  context.openedProduct = null;
  testCard.onkeydown({ key: ' ', preventDefault() {} });
  assert.equal(context.openedProduct, 1);
  for (const [quota, remaining, visible] of [
    [50, 26, false], [50, 25, false], [50, 24, true],
    [80, 40, false], [80, 39, true], [0, 0, false],
  ]) {
    testCard = null;
    vm.runInContext(`api=async()=>({items:[{id:1,nama:'Menu A',kode:'A',kategori:'makanan',min_pesan:4,kuota:${quota},sisa:${remaining},harga:10000,gambar:''}],tanggal:'2030-01-11',schedule:null})`, context);
    await context.loadCatalog();
    assert.equal(elements['#menu-grid'].innerHTML.includes('Sisa kuota:'), visible);
  }
  vm.runInContext("api=async()=>({items:[],tanggal:'2030-01-11',dailyCapacity:0,dailyUsed:0,dailyRemaining:0,dailyStatus:'full',habis:[],schedule:null})", context);
  await context.loadCatalog();
  assert.match(elements["#daily-quota-hint"].textContent, /sisa 0 dari 0 porsi/);
  console.log(
    "PASS: Pergantian tanggal mempertahankan keranjang dan hanya menampilkan pesan saat ada kendala",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
