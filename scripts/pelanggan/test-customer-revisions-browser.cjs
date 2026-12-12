// Render markup/CSS aplikasi tanpa bootstrap atau database; API dimock di browser.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { pathToFileURL } = require("node:url");

const chrome = process.argv[2];
const paymentOnly = process.argv.includes("--payment");
const receiptOnly = process.argv.includes("--receipt");
const progressOnly = process.argv.includes("--progress");
const deliveryTimeOnly = process.argv.includes("--delivery-time");
const customerOnly = process.argv.includes("--customer");
const authOnly = process.argv.includes("--auth");
if (!chrome) throw Error("Berikan path Chrome sebagai argumen.");
const root = process.cwd();
const output = fs.mkdtempSync(path.join(os.tmpdir(), "senoesa-revisions-"));
const read = (file) => fs.readFileSync(file, "utf8");
const url = (file) => pathToFileURL(path.resolve(file)).href;
const stripPhp = (html) => html.replace(/<\?(?:php|=)[\s\S]*?\?>/g, "");
const css = (files) =>
  files
    .map((file) =>
      read(file).replace(
        /url\((['"]?)(?!data:|https?:)([^)'"\s]+)\1\)/g,
        (_, quote, value) =>
          `url("${url(path.resolve(path.dirname(file), value))}")`,
      ),
    )
    .join("\n");
const customerCss = css([
  "public/pelanggan/assets/customer.css",
  "public/pelanggan/assets/catalog-mobile.css",
  "public/pelanggan/assets/quantity-input.css",
  "public/pelanggan/assets/holiday-notifications.css",
  "public/assets/component/icons.css",
]);
const authCss = css([
  "public/assets/css/app.css",
  "public/assets/component/icons.css",
]);
const assetBase = url("public/") + "/";
const customerBase = url("public/pelanggan/") + "/";
const layout = read("public/pelanggan/partials/layout.php").replace(
  /<\?php for \(\$hour = (\d+); \$hour <= (\d+); \$hour\+\+\): \?>\s*<option[^\n]*\$hour === (\d+)[^\n]*<\/option>\s*<\?php endfor; \?>/,
  (_, first, last, selected) => Array.from({length: Number(last) - Number(first) + 1}, (_, index) => {
    const hour = Number(first) + index;
    const label = String(hour).padStart(2, "0");
    return `<option value="${label}:00"${hour === Number(selected) ? " selected" : ""}>${label}.00</option>`;
  }).join(""),
);
const shellStart = layout.indexOf('<div class="customer-shell">');
const start = layout.slice(
  shellStart,
  layout.indexOf(
    "<?php",
    layout.indexOf('<div class="customer-content">', shellStart),
  ),
);
const footerStart = layout.indexOf(
  "</div>",
  layout.indexOf("function customer_foot"),
);
const end = layout.slice(
  footerStart,
  layout.indexOf('    <script src="assets/customer.js'),
);
const content = (file) =>
  stripPhp(read(file).slice(read(file).indexOf("?>") + 2)).replace(
    /<script>[\s\S]*?<\/script>/g,
    "",
  );
const fail = `const check=(v,m)=>{if(!v)throw Error(m)}; const box=e=>e.getBoundingClientRect();`;

// Menjalankan satu skenario browser pelanggan dan memeriksa hasil halamannya.
function run(
  name,
  page,
  markup,
  styles,
  code,
  width,
  height = 900,
  screenshot = false,
) {
  const frame = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="csrf-token" content="fixture-csrf"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="${page === "login" || page === "register" ? assetBase : customerBase}"><style>${styles}\n.rise{animation:none;opacity:1}</style></head><body data-page="${page}">${markup}<script>window.fixtureErrors=[];window.addEventListener('unhandledrejection',e=>fixtureErrors.push(String(e.reason)));window.addEventListener('error',e=>fixtureErrors.push(e.message));</script><script>${code}</script></body></html>`;
  const file = path.join(output, `${name}-${width}.html`);
  fs.writeFileSync(
    file,
    `<!doctype html><html><body style="margin:0"><iframe title="Fixture ${page}" style="border:0;width:${width}px;height:${height}px" srcdoc="${frame.replaceAll("&", "&amp;").replaceAll('"', "&quot;")}"></iframe></body></html>`,
  );
  const args = [
    "--headless",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--allow-file-access-from-files",
    `--user-data-dir=${path.join(output, "profile")}`,
    `--window-size=${Math.max(width, 800)},${height}`,
    "--virtual-time-budget=1500",
    "--dump-dom",
  ];
  if (screenshot)
    args.push(`--screenshot=${path.join(output, `${name}-${width}.png`)}`);
  const result = spawnSync(chrome, [...args, pathToFileURL(file).href], {
    encoding: "utf8",
    timeout: 30000,
  });
  assert.equal(result.status, 0, result.error?.message || result.stderr);
  assert.equal(
    result.stdout.match(/data-result="([^"]*)"/)?.[1],
    "PASS",
    `${name} ${width}px: ${result.stdout.slice(-1600)}`,
  );
  console.log(`PASS: ${name} ${width}x${height}`);
}

for (const page of paymentOnly || receiptOnly || customerOnly || deliveryTimeOnly
  ? []
  : ["login", "register"]) {
  const source = read(`public/${page}.php`);
  const markup = `<main class="app auth">${stripPhp(source.slice(source.indexOf("<section"), source.lastIndexOf("<?php foot")))}</main><div class="toast on" id="toast">Berhasil</div>`;
  const checks = `${fail}
    window.addEventListener('load',()=>{try {
        const logos=document.querySelectorAll('.auth-logo');check(logos.length===1,'Tepat satu logo');
        const toast=document.querySelector('#toast'),toastStyle=getComputedStyle(toast),toastBox=box(toast);
        check(toastStyle.position==='fixed'&&toastStyle.visibility==='visible','Notifikasi autentikasi tampil sebagai pop up');
        check(Math.abs((toastBox.left+toastBox.right)/2-innerWidth/2)<2&&toastBox.bottom<innerHeight&&toastBox.bottom>innerHeight-80,'Notifikasi di tengah bawah viewport');
        check(toastStyle.backgroundColor==='rgba(90, 90, 90, 0.4)','Latar notifikasi abu dengan opacity 40%');
        const logo=logos[0], app=document.querySelector('.app.auth'), hero=document.querySelector('.hero'), drift=hero.querySelector('.drift'), sheet=document.querySelector('.sheet'), form=document.querySelector('form'), submit=form.querySelector('button');
        check(logo.complete&&logo.naturalWidth>0,'Aset logo termuat');
        const l=box(logo),h=box(hero),a=box(app),s=box(sheet);check(l.width>0&&l.height>0,'Logo terlihat');
        check(l.left>=h.left&&l.right<=h.right+1&&l.top>=h.top&&l.bottom<=h.bottom+1,'Logo dalam hero');
        check(getComputedStyle(logo).objectFit==='contain','Proporsi logo dipertahankan');
        const d=box(drift);check(d.width>=h.width+401&&d.height>=h.height+259,'Lapisan pattern menutup hero sepanjang animasi');
        if(innerWidth<760){
            const ss=getComputedStyle(sheet),as=getComputedStyle(app),bs=getComputedStyle(document.body),vw=document.documentElement.clientWidth;
            check(Math.abs(a.left)<1&&Math.abs(a.right-vw)<1&&a.right>=innerWidth-20,'Lebar .app.auth memenuhi viewport');
            check(a.height>=innerHeight-1,'Tinggi .app.auth minimal setinggi viewport');
            check(s.top>=h.bottom-1,'Sheet tidak menimpa hero');
            check(parseFloat(ss.borderTopLeftRadius)===0&&parseFloat(ss.borderTopRightRadius)===0,'Sudut atas sheet rata pada mobile');
            check(parseFloat(as.borderTopLeftRadius)===0&&as.boxShadow==='none','Container auth tanpa bingkai luar pada mobile');
            check(parseFloat(bs.paddingLeft)===0&&parseFloat(bs.paddingRight)===0&&parseFloat(bs.paddingTop)===0,'Body tanpa padding luar pada mobile');
            if(innerHeight>560){
                check(l.height>=160&&l.height<=200,'Logo auth mobile diperbesar proporsional');
                const text=document.querySelector('.hello');
                if(text){
                    const t=box(text);
                    check(Math.abs(l.bottom-t.bottom)<=6,'Bagian bawah logo sejajar teks welcome');
                    check(l.left>=t.right,'Logo tidak menimpa teks welcome secara horizontal');
                }
            }
        }else{
            check(Math.abs((l.left+l.right-h.left-h.right)/2)<2&&Math.abs((l.top+l.bottom-h.top-h.bottom)/2)<2,'Logo auth desktop di tengah hero');
            check(l.height>132,'Logo auth desktop diperbesar');
            check(s.left>=h.right-1,'Layout desktop dua kolom');
        }
        const text=document.querySelector('.hello');if(text){const t=box(text);check(l.bottom<=t.top||l.left>=t.right||l.right<=t.left,'Logo tidak menimpa welcome');}
        check(submit.getBoundingClientRect().width>0,'Submit dapat diakses');
        check(document.documentElement.scrollWidth<=innerWidth,'Tidak ada overflow horizontal');
        submit.scrollIntoView({block:'center',inline:'nearest'});
        const sb=submit.getBoundingClientRect();
        check(sb.height>0&&sb.top>=0&&sb.bottom<=innerHeight+1,'Tombol submit dapat digulir ke viewport');
        parent.document.body.dataset.result='PASS';
    }catch(e){parent.document.body.dataset.result='FAIL: '+e.message;}});`;
  for (const width of [320, 390, 430, 431, 759, 760, 1280])
    run(
      page,
      page,
      markup,
      authCss,
      checks,
      width,
      900,
      [390, 1280].includes(width),
    );
  run(`${page}-short`, page, markup, authCss, checks, 390, 480, false);
  run(`${page}-landscape`, page, markup, authCss, checks, 844, 390, true);
}

const fixtures = [
  {
    id: 1,
    nama: "Menu tersedia",
    kategori: "makanan",
    gambar: "NK-01.png",
    harga: 10000,
    min_pesan: 4,
    minimum: 4,
    kuota: 50,
    sisa: 25,
    available: true,
  },
  {
    id: 2,
    nama: "Menu hampir habis",
    kategori: "makanan",
    gambar: "NK-01.png",
    harga: 10000,
    min_pesan: 4,
    minimum: 4,
    kuota: 50,
    sisa: 24,
    available: true,
  },
  {
    id: 3,
    nama: "Menu habis",
    kategori: "makanan",
    gambar: "NK-01.png",
    harga: 10000,
    min_pesan: 4,
    minimum: 4,
    kuota: 50,
    sisa: 0,
    available: false,
    stok_status: "full",
  },
];
const mock = `window.fixtureProducts=${JSON.stringify(fixtures)};window.fixtureMode='normal';window.fixturePosts=0;window.fixtureOrders=[];
const fixtureDetail={id:10,kode:'UJI-10',items:[],status:'menunggu_pembayaran',can_cancel:false,can_upload_proof:true,total:40000,tgl_kirim:'2030-01-10T16:30:00+07:00',created_at:'2030-01-01',payment_expires_at:new Date(Date.now()+3600000).toISOString(),foto_kiriman_list:[]};
window.fetch=async(input,options={})=>{const u=String(input);if(options.method==='POST'){fixturePosts++;if(fixtureMode==='capture-order'){window.fixtureOrderBody=JSON.parse(options.body);return {ok:false,status:422,json:async()=>({error:'Fixture berhenti sebelum menyimpan'})};}if(fixtureMode==='upload-network')throw Error('Offline');if(fixtureMode==='upload-json')return {ok:true,status:200,json:async()=>{throw SyntaxError('Invalid JSON')}};if(fixtureMode==='upload-422')return {ok:false,status:422,json:async()=>({error:'Gunakan gambar JPG, PNG, atau WebP'})};if(fixtureMode==='upload-500')return {ok:false,status:500,json:async()=>({error:'Gagal menyimpan bukti'})};if(fixtureMode==='upload-success'){fixtureDetail.status='menunggu_validasi';fixtureDetail.bukti_bayar='uploads/payments/fixture.png';return {ok:true,status:200,json:async()=>({ok:true})};}if(fixtureMode==='upload-success-refresh-error'){fixtureMode='detail-error';return {ok:true,status:200,json:async()=>({ok:true})};}}
if(u.includes('orders.php?id=')){if(fixtureMode==='detail-error')throw Error('Offline');return {ok:true,status:200,json:async()=>fixtureDetail};}
if(u.includes('addresses=')&&fixtureMode==='addresses-error')throw Error('Offline');
if(u.includes('payment-methods')){if(fixtureMode==='method-error')throw Error('Offline');return {ok:true,status:200,json:async()=>({items:fixtureMode==='qris-error'?[{nama:'QRIS',gambar:'uploads/payment-methods/fixture-missing.png'}]:[]})};}
let d=u.includes('catalog.php')?{items:fixtureProducts,habis:[],schedule:null,tanggal:'2030-01-10',dailyStatus:'available',dailyCapacity:150,dailyRemaining:150}:u.includes('addresses=')?{addresses:[]}:u.includes('orders.php')?{orders:fixtureOrders}:{};
return {ok:true,status:200,json:async()=>d};};
const baseFetch=window.fetch;
let receiptMode='', receiptPosts=0, receiptRequests=[], completeFilterReads=0, finishReceiptPost;
window.fetch=async(input,options={})=>{
    if(input==='api/orders.php?status=selesai'&&receiptMode){
        completeFilterReads++;
        return {ok:true,json:async()=>({orders:[fixtureDetail,{...fixtureDetail,id:11,kode:'UJI-11',status:'selesai'}]})};
    }
    const body=typeof options.body==='string'?JSON.parse(options.body):null;
    if(body?.action!=='confirm_received')return baseFetch(input,options);
    receiptPosts++;
    receiptRequests.push({input,method:options.method,token:options.headers['X-CSRF-Token'],body});
    if(receiptMode==='server-error')return {ok:false,status:500,json:async()=>({error:'Konfirmasi penerimaan belum dapat disimpan'})};
    if(receiptMode==='network-error')throw Error('Offline');
    await new Promise(resolve=>finishReceiptPost=resolve);
    fixtureDetail.status='diterima';
    fixtureDetail.can_confirm_received=false;
    if(receiptMode==='refresh-error')fixtureMode='detail-error';
    return {ok:true,json:async()=>({ok:true,status:'diterima'})};
};`;
const script = read("public/pelanggan/assets/customer.js");
for (const page of authOnly
  ? []
  : paymentOnly || receiptOnly
    ? ["history"]
    : deliveryTimeOnly
      ? ["catalog", "history"]
      : ["catalog", "history", "notifications"]) {
  const file =
    page === "catalog"
      ? "public/pelanggan/index.php"
      : page === "history"
        ? "public/pelanggan/riwayat.php"
        : "public/pelanggan/notifikasi.php";
  const markup = stripPhp(start) + content(file) + stripPhp(end);
  const checks = `${fail}
    window.addEventListener('load',()=>setTimeout(async()=>{try{
        if(!${paymentOnly}&&!${receiptOnly}&&!${deliveryTimeOnly}){
        const area=document.querySelector('.customer-content');
        const pattern=[document.querySelector('.customer-main'),area].flatMap(e=>['::before','::after'].map(p=>getComputedStyle(e,p))).find(s=>s.backgroundImage.includes('Pattern_Se.Noesa_Background.png'));
        check(pattern&&Number(pattern.opacity)===0.4,'Pola latar memakai opacity 0.4');
        check(pattern.pointerEvents==='none','Pola tidak menghalangi interaksi');
        if(document.body.dataset.page==='catalog'){
            const catalogPolicies=document.querySelectorAll('.catalog-policy--catalog');
            const deliveryPanel=document.querySelector('.date-panel--delivery');
            check(catalogPolicies.length===1&&!!document.querySelector('.customer-content .catalog-policy--catalog'),'Satu info pemesanan di katalog');
            check(!!(catalogPolicies[0].compareDocumentPosition(deliveryPanel)&Node.DOCUMENT_POSITION_FOLLOWING),'Info katalog sebelum tanggal pengiriman');
            check(catalogPolicies[0].innerText.includes('Pemesanan minimal H-7'),'Info katalog memuat Pemesanan minimal H-7');
        }
        const checkoutPolicies=document.querySelectorAll('#checkout-dialog .catalog-policy');
        const date=document.querySelector('label[for="checkout-date"]');
        check(checkoutPolicies.length===1,'Satu info pemesanan di checkout');
        check(document.querySelectorAll('.catalog-policy').length===(document.body.dataset.page==='catalog'?2:1),'Jumlah total info pemesanan sesuai halaman');
        check(!!(checkoutPolicies[0].compareDocumentPosition(date)&Node.DOCUMENT_POSITION_FOLLOWING),'Info checkout sebelum tanggal');
        check(checkoutPolicies[0].textContent.includes('Pemesanan minimal H-7'),'Info checkout memuat Pemesanan minimal H-7');
        }
        check(document.documentElement.scrollWidth<=innerWidth,'Tidak ada overflow horizontal');
        if(${deliveryTimeOnly}){
            if(document.body.dataset.page==='catalog'){
                cart[1]=4;openCart();
                const cartDialog=document.querySelector('#cart-dialog'),checkoutDialog=document.querySelector('#checkout-dialog');
                const continueCheckout=document.querySelector('#continue-checkout');
                fixtureMode='addresses-error';await continueCheckout.onclick();
                check(cartDialog.open&&!checkoutDialog.open&&document.querySelector('#cart-checkout-error').innerText.includes('Daftar alamat belum dapat dimuat'),'Keranjang tetap terbuka saat alamat gagal dimuat');
                fixtureMode='normal';await continueCheckout.onclick();
                check(!cartDialog.open&&checkoutDialog.open,'Checkout terbuka setelah alamat berhasil dimuat ulang');
                const form=document.querySelector('#checkout-form'),time=form.elements.waktu_kirim;
                check(time?.type==='select-one'&&time.value==='12:00','Jam awal 12:00 tersedia');
                time.value='16:00';
                check(new FormData(form).get('waktu_kirim')==='16:00','FormData memuat jam pilihan');
                form.elements.simpan_alamat.checked=false;fixtureMode='capture-order';
                await submitOrder({preventDefault(){},currentTarget:form});
                check(fixtureOrderBody.waktu_kirim==='16:00','Payload checkout mengirim jam pilihan');
                checkoutDialog.close();await openCheckout();
                check(time.value==='16:00','Jam pilihan bertahan saat draft gagal dibuka ulang');
            }else{
                fixtureOrders=[{...fixtureDetail,items:[{nama:'Menu uji',qty:4}]}];
                await loadHistory();await openHistoryDetail(10);
                check(document.querySelector('#history-list').innerText.includes('16.30')&&document.querySelector('#history-list').innerText.includes('WIB'),'Kartu riwayat menampilkan jam WIB');
                check(document.querySelector('#history-detail').innerText.includes('16.30')&&document.querySelector('#history-detail').innerText.includes('WIB'),'Detail riwayat menampilkan jam WIB');
                fixtureDetail.tgl_kirim='2030-01-12T16:30:00+07:00';await openHistoryDetail(10);
                check(document.querySelector('#history-detail').innerText.includes('16.30'),'Jam tetap terlihat setelah tanggal berubah');
                fixtureDetail.tgl_kirim=null;fixtureOrders[0].tgl_kirim=null;await loadHistory();await openHistoryDetail(10);
                check(document.querySelector('#history-list').innerText.includes('Kirim -')&&!document.querySelector('#history-detail').innerText.includes('Tanggal kirim- WIB'),'Data lama tanpa tanggal tetap aman');
            }
            parent.document.body.dataset.result='PASS';return;
        }
        if(document.body.dataset.page==='catalog'){
            const cards=document.querySelectorAll('.menu-card');check(cards.length===3,'Katalog asli dirender');
            check(!cards[0].innerText.includes('Sisa kuota'),'50% tidak tampil');check(cards[1].innerText.includes('24 porsi'),'Di bawah 50% tampil');check(cards[2].innerText.includes('Stok habis'),'Stok habis tetap tampil');
            showProduct({...fixtureProducts[0],sisa:29});let s=document.querySelector('#detail-sisa');check(!s.checkVisibility(),'Detail tepat50% tersembunyi');
            document.querySelector('[data-qty="plus"]').click();check(s.checkVisibility()&&s.innerText.includes('24'),'Detail melewati ambang tampil');
            document.querySelector('[data-qty="minus"]').click();check(!s.checkVisibility(),'Kurangi kembali menyembunyikan');
            document.querySelector('#add-to-cart').click();openCart();check(document.querySelector('#cart-dialog').open,'Keranjang terbuka');document.querySelector('#cart-dialog').close();
            await openCheckout();check(document.querySelector('#checkout-dialog').open,'Checkout terbuka');document.querySelector('#checkout-dialog').close();
        }
        if(document.body.dataset.page==='history'){
            const doneSteps=()=>[...document.querySelectorAll('#history-detail .detail-step.done')].map(step=>step.textContent);
            if(${receiptOnly} || !${paymentOnly}){
                const select=s=>document.querySelector(s);
                const receipt=()=>select('#confirm-received');
                const readStatus=()=>select('#history-detail .status-label').textContent;
                const choose=async confirm=>{
                    const attempt=receipt().onclick();
                    check(select('#customer-confirm-title').textContent==='Konfirmasi Pesanan Diterima','Dialog penerimaan terbuka');
                    select(confirm?'[data-confirm]':'[data-cancel]').click();
                    return attempt;
                };
                Object.assign(fixtureDetail,{status:'selesai',can_confirm_received:false,can_upload_proof:false,foto_kiriman_list:['uploads/dispatch/fixture.jpg']});
                await openHistoryDetail(10);
                check(!receipt(),'Server menentukan izin konfirmasi');
                fixtureDetail.can_confirm_received=true;
                await openHistoryDetail(10);
                check(receipt()&&readStatus()==='Selesai'&&doneSteps().length===5,'Pesanan selesai dapat dikonfirmasi');
                await choose(false);
                check(receiptPosts===0&&!receipt().disabled,'Batal tidak mengirim POST dan tombol kembali aktif');
                receiptMode='server-error';await choose(true);
                check(select('#receipt-error').checkVisibility()&&select('#receipt-error').textContent.includes('belum dapat disimpan')&&!receipt().disabled,'Kegagalan server ditampilkan dan dapat dicoba lagi');
                receiptMode='network-error';await choose(true);
                check(receipt().disabled&&select('#reload-receipt').checkVisibility(),'Hasil tidak pasti mewajibkan muat ulang');
                await select('#reload-receipt').onclick();
                check(!receipt().disabled&&receiptPosts===2,'Muat ulang mengecek status tanpa mengirim ulang POST');
                select('#history-dialog').close();
                select('#history-tabs [data-status="selesai"]').click();
                await loadHistory();
                await openHistoryDetail(10);
                const reads=completeFilterReads;
                receiptMode='refresh-error';
                const success=choose(true);
                await Promise.resolve();
                check(receipt().disabled,'Tombol nonaktif selama POST');
                await receipt().onclick();
                check(receiptPosts===3&&receiptRequests.every(r=>r.input==='api/orders.php'&&r.method==='POST'&&r.token==='fixture-csrf'&&r.body.id===10),'Klik ganda hanya mengirim satu POST dengan CSRF dan ID yang benar');
                finishReceiptPost();await success;
                check(!receipt()&&select('#history-detail').innerText.includes('berhasil dikonfirmasi'),'POST berhasil tetap dilaporkan saat detail gagal dimuat ulang');
                check(completeFilterReads===reads+1&&[...document.querySelectorAll('#history-list .status-label')].map(e=>e.textContent).join(',')==='Diterima,Selesai','Daftar Selesai dimuat ulang melalui filter server dan menampilkan kedua status');
                fixtureMode='normal';await select('#retry-payment').onclick();
                check(readStatus()==='Diterima'&&!receipt()&&doneSteps().length===5&&!!select('#history-detail .dispatch-photo-link'),'Detail Diterima mempertahankan progres selesai dan foto kiriman');
                check(receiptPosts===3&&!fixtureErrors.length,'Tidak ada POST ulang atau error JavaScript');
                if(${receiptOnly}){parent.document.body.dataset.result='PASS';return;}
                Object.assign(fixtureDetail,{status:'menunggu_pembayaran',can_upload_proof:true,foto_kiriman_list:[]});
            }
            fixtureMode='normal';await openHistoryDetail(10);
            check(doneSteps().join(',')==='Pesanan,Pembayaran','Sebelum unggah bukti proses berada pada tahap Pembayaran');
            check(!!document.querySelector('#payment-countdown'),'Sebelum upload hitung mundur terlihat');
            check(!!document.querySelector('#payment-methods'),'Metode tampil ketika pembayaran masih terbuka');
            fixtureMode='upload-success';await document.querySelector('#proof-form').onsubmit({preventDefault(){}});
            check(doneSteps().join(',')==='Pesanan,Pembayaran,Verifikasi','Setelah upload Verifikasi ikut ditandai saat menunggu verifikasi');
            check(!document.querySelector('#payment-countdown'),'Sesudah upload hitung mundur hilang');
            check(!document.querySelector('#payment-methods')&&!!document.querySelector('#replace-proof'),'Sesudah upload QRIS hilang dan bukti tetap dapat diganti');
            check(document.querySelector('#history-detail .status-label').textContent==='Menunggu verifikasi','Badge tetap menunggu verifikasi');
            fixtureMode='normal';await openHistoryDetail(10);
            check(doneSteps().join(',')==='Pesanan,Pembayaran,Verifikasi','Muat ulang tetap menandai sampai Verifikasi');
            check(!document.querySelector('#payment-countdown'),'Muat ulang tidak menyalakan timer lama');
            fixtureDetail.status='diproses';await openHistoryDetail(10);
            check(doneSteps().join(',')==='Pesanan,Pembayaran,Verifikasi,Diproses','Validasi Admin memajukan status ke Diproses');
            fixtureDetail.status='selesai';await openHistoryDetail(10);
            check(doneSteps().length===5,'Status selesai menandai seluruh tahap');
            for(const status of ['ditolak','dibatalkan']){
                fixtureDetail.status=status;await openHistoryDetail(10);
                check(doneSteps().length===0&&document.querySelector('#history-detail .detail-status-line').textContent.includes('Pesanan'),'Status terminal tetap memakai tampilan ringkas '+status);
            }
            fixtureDetail.status='menunggu_pembayaran';fixtureDetail.bukti_bayar='';
            if(${progressOnly}){parent.document.body.dataset.result='PASS';return;}
            fixtureMode='detail-error';await openHistoryDetail(10);check(document.querySelector('#history-dialog').open,'Error detail tetap membuka dialog');check(document.querySelector('[role="alert"]').checkVisibility(),'Error detail terlihat');
            fixtureMode='method-error';await openHistoryDetail(10);check(document.querySelector('#history-detail').innerText.includes('Metode pembayaran belum dapat dimuat'),'Error metode terlihat');
            check(!!document.querySelector('#proof-form'),'Form bukti tetap tersedia');
            fixtureMode='qris-error';await openHistoryDetail(10);await new Promise(resolve=>setTimeout(resolve,50));
            check(document.querySelector('.qris-display').innerText.includes('Gambar pembayaran belum dapat dimuat'),'Gagal gambar QRIS diberi pesan');
            check(!document.querySelector('.qris-display img[src*="NK-01"]'),'QRIS tidak diganti gambar menu');
            for(const mode of ['upload-422','upload-500','upload-network','upload-json']){
                fixtureMode='normal';await openHistoryDetail(10);fixtureMode=mode;
                const form=document.querySelector('#proof-form');form.elements.nama_pembayar.value='Pelanggan uji';
                const before=fixturePosts;await form.onsubmit({preventDefault(){}});
                const error=document.querySelector('#proof-error');check(error.textContent&&error.checkVisibility(),'Error upload terlihat '+mode);
                check(document.activeElement===document.querySelector('#payment-status'),'Fokus ke pesan pembayaran '+mode);
                check(form.elements.nama_pembayar.value==='Pelanggan uji','Input dipertahankan '+mode);
                check(fixturePosts===before+1,'Tidak auto retry POST '+mode);
                check(form.querySelector('button').disabled===(mode==='upload-network'||mode==='upload-json'),'Retry sesuai kepastian hasil '+mode);
            }
            fixtureMode='normal';await openHistoryDetail(10);fixtureMode='upload-success-refresh-error';
            const before=fixturePosts;await document.querySelector('#proof-form').onsubmit({preventDefault(){}});
            check(document.querySelector('#history-detail').innerText.includes('Bukti pembayaran berhasil dikirim'),'POST berhasil tidak dilaporkan gagal');
            check(!document.querySelector('#proof-form'),'Tidak menawarkan submit ulang setelah konfirmasi sukses');
            check(fixturePosts===before+1,'Tidak POST ulang saat refresh gagal');
        }
        check(!fixtureErrors.length,'Tidak ada unhandled rejection: '+fixtureErrors.join(','));
        parent.document.body.dataset.result='PASS';
    }catch(e){parent.document.body.dataset.result='FAIL: '+e.message;console.error(e);}},200));`;
  for (const width of [320, 390, 1280])
    run(
      page,
      page,
      markup,
      customerCss,
      mock + "\n" + script + "\n" + checks,
      width,
      900,
      width === 390,
    );
}
console.log(`Screenshot/fixtures: ${output}`);
