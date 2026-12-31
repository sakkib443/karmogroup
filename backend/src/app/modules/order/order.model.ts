import { Schema, model } from 'mongoose';

/**
 * Karmo's order desk, in the order an order moves through it: placed on the site,
 * confirmed by phone, sent to the factory, entered with the courier, and handed
 * over (shipped).
 */
export const ORDER_FLOW = ['pending', 'confirmed', 'factory', 'courier_entry', 'shipped'] as const;

/**
 * Waiting for the courier. 'challan_ready' was a step of its own before it; the orders still
 * saved with it are at Courier Entry everywhere: shown, counted and booked as such.
 */
export const AT_COURIER_ENTRY = ['courier_entry', 'challan_ready'];
/** A saved status as the pages show it. */
export const shownStatus = (s: string) => (s === 'challan_ready' ? 'courier_entry' : s);

/** Every status an order can hold: the flow, what happens after it, and the older courier steps kept for existing data. */
export const ORDER_STATUSES = [
    ...ORDER_FLOW,
    'delivered', 'cancelled', 'returned', 'refunded',
    // Put aside for now (the customer asked to wait, stock, a question) — not a sale until it moves on.
    'hold',
    'challan_ready', 'processing', 'on_the_way', 'out_for_delivery', 'delivery_attempt',
] as const;

/**
 * Saved for the payment page, but no money has come: NOT an order yet. It becomes one
 * (pending) when the gateway says it is paid, or when the customer or staff choose cash
 * (placeOrder in order.service.ts). Every find, count and report leaves these out; see the
 * hooks at the end of this schema. Staff see them on the Incomplete orders page.
 */
export const INCOMPLETE = 'incomplete';
/** A status condition that counts the incomplete ones too. */
export const ANY_STATUS = { $in: [...ORDER_STATUSES, INCOMPLETE] };

export const ORDER_STATUS_LABEL: Record<string, string> = {
    // The owner's names (31 Dec 2026): Order Confirmed → Order Placed → Book a Courier.
    pending: 'Pending', confirmed: 'Order Confirmed', factory: 'Order Placed', challan_ready: 'Book a Courier',
    courier_entry: 'Book a Courier', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled',
    returned: 'Returned', refunded: 'Refunded', hold: 'Hold for Later', processing: 'Processing', on_the_way: 'On the way',
    out_for_delivery: 'Out for delivery', delivery_attempt: 'Delivery attempt',
};

const orderItemSchema = new Schema({
    // A product from the products collection. Empty for Karmo catalogue lines
    // (mattress, foam, pillows…), which live in the website's data and arrive by slug.
    product: { type: Schema.Types.ObjectId, ref: 'Product' },
    slug: { type: String, default: '' },
    // Its colour / size variant, when the product has them.
    variant: { type: Schema.Types.ObjectId },
    // Which factory makes it — one challan per division (mattress, foam, fiber_pillow, hometex…).
    division: { type: String, default: '' },
    name: { type: String, required: true },
    thumbnail: { type: String, default: '' },
    price: { type: Number, required: true },
    // The list ("was") price, when the line sold below it — shown struck through.
    originalPrice: { type: Number, default: 0 },
    // Unit cost (buying price) snapshotted at purchase time — powers COGS / net-profit.
    // Kept internal; never surfaced to the customer.
    cost: { type: Number, default: 0 },
    quantity: { type: Number, required: true, min: 1 },
    total: { type: Number, required: true },
    color: { type: String, default: '' },
    size: { type: String, default: '' },
    // Catalogue lines: what the website priced (inches), and the foam part when it is one.
    dims: { type: new Schema({ width: Number, length: Number, height: Number }, { _id: false }), default: undefined },
    option: { type: String },
    // Pieces already taken back in a part return .
    returnedQty: { type: Number, default: 0, min: 0 },
}, { _id: true });

/** Who did something — kept as a snapshot so the log still reads right if the account changes. */
const actorSchema = new Schema({
    id: { type: Schema.Types.ObjectId, ref: 'User' },
    name: { type: String, default: '' },
    role: { type: String, default: '' },
}, { _id: false });

const timelineSchema = new Schema({
    status: { type: String },
    note: { type: String, default: '' },
    // Goods coming back and money given back: how many pieces, how much (order.movements.ts).
    pieces: { type: Number, default: undefined },
    amount: { type: Number, default: undefined },
    by: { type: actorSchema, default: undefined },
    createdAt: { type: Date, default: Date.now },
}, { _id: false });

/** One SMS sent to the customer from the order desk. */
const smsSchema = new Schema({
    kind: { type: String, default: 'confirmed' },          // confirmed | cancelled
    to: { type: String, default: '' },
    message: { type: String, default: '' },
    status: { type: String, enum: ['sent', 'failed', 'not_configured'], default: 'sent' },
    providerRef: { type: String, default: '' },
    error: { type: String, default: '' },
    by: { type: actorSchema },
    at: { type: Date, default: Date.now },
});

/** One product leaving the factory: each piece is scanned out exactly once. */
const unitSchema = new Schema({
    code: { type: String, required: true },               // M1000-1
    itemIndex: { type: Number, required: true },           // index into order.items
    scannedAt: { type: Date },
    scannedBy: { type: actorSchema },
    method: { type: String, enum: ['scan', 'manual'] },
}, { _id: false });

/** A duplicate printed after the original — who allowed it and why. */
const reprintSchema = new Schema({
    at: { type: Date, default: Date.now },
    by: { type: actorSchema },
    reason: { type: String, default: '' },
}, { _id: false });

/**
 * One challan: the products of a single division on this order. Its number is reserved
 * when the order is confirmed; the original is issued once, after every piece is scanned.
 */
const jobSchema = new Schema({
    division: { type: String, required: true },
    challanNo: { type: String, required: true },          // M1000
    units: { type: [unitSchema], default: [] },
    issuedAt: { type: Date },
    issuedBy: { type: actorSchema },
    reprints: { type: [reprintSchema], default: [] },
});

const shippingAddressSchema = new Schema({
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String, default: '' },
    address: { type: String, required: true },
    area: { type: String, default: '' },
    city: { type: String, default: '' },
    postalCode: { type: String, default: '' },
}, { _id: false });

/** One ad platform's answer to the order's Purchase (server-side tracking). */
const trackingSentSchema = new Schema({
    event: { type: String, default: '' },        // Purchase, CompletePayment, purchase
    status: { type: String, enum: ['sent', 'failed', 'skipped'], default: 'sent' },
    at: { type: Date },
    error: { type: String, default: '' },
}, { _id: false });

/**
 * Where a website order came from (the ad networks' cookies and click IDs, the UTM tags,
 * all from the customer's browser and shape-checked in tracking.attribution.ts) and what
 * the server told Meta, GA4 and TikTok about it.
 */
const trackingSchema = new Schema({
    fbp: String, fbc: String, ttp: String, ttclid: String, gclid: String,
    gaClientId: String, gaSessionId: String,
    utmSource: String, utmMedium: String, utmCampaign: String, utmContent: String, utmTerm: String,
    landingPath: String, pageUrl: String,
    referrer: String, inApp: String,
    vid: String,                          // the browser's random visitor ID (matching only)
    // Set by the first sender of each event, so each is sent only once.
    claimedAt: { type: Date },            // Purchase
    deliveredClaimedAt: { type: Date },   // Delivered
    refundClaimedAt: { type: Date },      // refund (GA4)
    sent: {
        meta: { type: trackingSentSchema, default: undefined },
        ga4: { type: trackingSentSchema, default: undefined },
        tiktok: { type: trackingSentSchema, default: undefined },
        // Later news about the same order.
        metaDelivered: { type: trackingSentSchema, default: undefined },
        ga4Delivered: { type: trackingSentSchema, default: undefined },
        ga4Refund: { type: trackingSentSchema, default: undefined },
    },
}, { _id: false });

/** The fake-order check: how doubtful the order looked, why, and what staff decided. */
const riskSchema = new Schema({
    score: { type: Number, default: 0 },
    level: { type: String, enum: ['none', 'low', 'medium', 'high'], default: 'none' },
    reasons: { type: [new Schema({ code: String, text: String, points: Number }, { _id: false })], default: [] },
    checkedAt: { type: Date },
    verdict: { type: String, enum: ['', 'genuine', 'fake'], default: '' },
    verdictBy: { type: actorSchema, default: undefined },
    verdictAt: { type: Date },
    verdictNote: { type: String, default: '' },
}, { _id: false });

/**
 * A vendor order's money as it stood when it was saved (vendor.service.ts →
 * snapshotVendorLines): later changes to the vendor's price list or default commission
 * never change it. Whole taka. Not loaded unless asked for (select: false), so it never
 * reaches the customer or the factory.
 */
const vendorLineSnapshotSchema = new Schema({
    itemId: { type: Schema.Types.ObjectId },              // order.items[]._id
    name: { type: String, default: '' },
    size: { type: String, default: '' },
    sku: { type: String, default: '' },
    quantity: { type: Number, default: 0 },
    priceRow: { type: Schema.Types.ObjectId, ref: 'VendorPrice', default: null }, // null = no row covered the day
    // Where the line's terms came from: its own price row, the vendor's campaign of the day, or
    // (neither) the vendor's default commission. Older orders have none of these four.
    terms: { type: String, default: '' },                  // row | campaign | default
    campaign: { type: Schema.Types.ObjectId, ref: 'VendorCampaign', default: null },
    campaignName: { type: String, default: '' },
    discountPct: { type: Number, default: 0 },             // the campaign's percent off MRP
    listPrice: { type: Number, default: 0 },               // the vendor's price by its terms (0 = none); salePrice differs only when an admin changed it
    rowSize: { type: String, default: '' },               // '' = the row was for every size
    mrp: { type: Number, default: 0 },
    salePrice: { type: Number, default: 0 },               // what it was sold for per piece = the order line's price (older orders: the price row's)
    linePrice: { type: Number, default: 0 },               // the order line's own price per piece
    discount: { type: Number, default: 0 },                // mrp − salePrice, per piece
    commissionType: { type: String, enum: ['percent', 'fixed', 'default'], default: 'percent' },
    commissionValue: { type: Number, default: 0 },
    commissionPerPiece: { type: Number, default: 0 },
    commission: { type: Number, default: 0 },              // per piece × quantity
    saleTotal: { type: Number, default: 0 },               // salePrice × quantity
    payable: { type: Number, default: 0 },                 // saleTotal − commission (vendor pays Karmo)
    flags: { type: [String], default: [] },                // no_price_row | price_differs | commission_capped | two_rows
}, { _id: false });
const vendorSnapshotSchema = new Schema({
    vendor: { type: Schema.Types.ObjectId, ref: 'Vendor' },
    vendorName: { type: String, default: '' },
    priceDate: { type: String, default: '' },              // Dhaka day whose prices were used, YYYY-MM-DD
    campaign: { type: Schema.Types.ObjectId, ref: 'VendorCampaign', default: null }, // the campaign running that day, if any
    campaignName: { type: String, default: '' },
    defaultCommission: { type: Number, default: 0 },
    lines: { type: [vendorLineSnapshotSchema], default: [] },
    saleTotal: { type: Number, default: 0 },
    commissionTotal: { type: Number, default: 0 },
    payableTotal: { type: Number, default: 0 },
    flags: { type: [String], default: [] },
    takenAt: { type: Date },
}, { _id: false });

const orderSchema = new Schema(
    {
        orderId: { type: String, unique: true },
        user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        items: { type: [orderItemSchema], required: true },
        shippingAddress: { type: shippingAddressSchema, required: true },

        // Pricing
        subtotal: { type: Number, required: true },
        shippingCost: { type: Number, default: 0 },
        shippingFreeReason: { type: String, default: '' }, // '' | product | coupon | threshold | quantity | staff
        shippingMode: { type: String, enum: ['auto', 'free', 'custom'] },   // set by staff at the desk or in Edit order
        discount: { type: Number, default: 0 },
        total: { type: Number, required: true },
        couponCode: { type: String, default: '' },        // primary/first applied coupon (kept for display + back-compat)
        couponCodes: { type: [String], default: [] },     // all applied coupons when several are stacked on one order

        // ── What this order holds right now (order.service.ts → moveOrder) ──
        // Each is changed only together with the status, in one atomic write, so cancelling,
        // re-opening or returning an order gives back / takes again coupon uses and the
        // customer's totals exactly once. Orders from before these fields have none of them
        // (undefined): they are read from the status (holdsOf).
        // Its goods are counted in the products' totalSold. (The name is from when stock was counted.)
        stockReserved: { type: Boolean },
        // The codes whose use is counted in coupon.usedCount for this order.
        couponsCounted: { type: [String], default: undefined },
        // Codes on the order whose use could not be counted (the coupon was used up by the
        // time the order was placed or re-opened). The customer keeps the price; staff see it.
        couponsNotCounted: { type: [String], default: undefined },
        // The order is in the customer's totalOrders / totalSpent, and with which amount.
        customerCounted: { type: Boolean },
        customerCountedAmount: { type: Number },

        // Status
        status: {
            type: String,
            enum: [...ORDER_STATUSES, INCOMPLETE],
            default: 'pending',
        },
        cancelReason: { type: String, default: '' },
        confirmedAt: { type: Date },
        confirmedBy: { type: actorSchema },
        cancelledAt: { type: Date },
        cancelledBy: { type: actorSchema },
        paymentMethod: {
            type: String,
            enum: ['cod', 'bkash', 'rocket', 'nagad', 'sslcommerz', 'bank'],
            default: 'bkash',
        },
        paymentStatus: {
            type: String,
            enum: ['pending', 'paid', 'failed', 'refunded'],
            default: 'pending',
        },
        transactionId: { type: String, default: '' },
        paidAt: { type: Date },
        // Given back for part of the goods (Returns); the order itself stands (report/sales.ts).
        returnedAmount: { type: Number, default: 0, min: 0 },
        // A return request is being saved at this moment (return.service.ts).
        returnAskedAt: { type: Date },
        // "Paid" only because it was marked delivered (cash at the door), so undoing Delivered undoes it.
        paidOnDelivery: { type: Boolean },
        // "Paid" on the demo screen (no gateway keys yet) — no real money came in.
        demoPayment: { type: Boolean, default: false },
        paymentDetails: {
            senderNumber: { type: String, default: '' },
            transactionId: { type: String, default: '' },
            paymentTime: { type: String, default: '' },
        },
        trackingNumber: { type: String, default: '' },
        carrier: { type: String, default: '' },
        consignmentId: { type: String, default: '' },   // courier consignment id (Pathao or Steadfast)
        courierStatus: { type: String, default: '' },   // raw courier status as the courier reports it
        courierFee: { type: Number, default: 0 },        // what the courier charges Karmo for this parcel
        courierBookedAt: { type: Date },
        courierCod: { type: Number },                    // cash the courier was asked to collect, at booking
        // What it was before staff marked the order paid while the parcel was out (then it is set to 0); put back if "paid" is undone.
        courierCodBefore: { type: Number },
        // The courier delivered it and the goods came back afterwards through Returns: for the courier it stays a delivery.
        returnedByCustomer: { type: Boolean },
        courierReturnFee: { type: Number },  // what the courier charged for bringing it back (empty = not reported yet; 0 = reported free)
        courierPayout: { type: Schema.Types.ObjectId, ref: 'CourierPayout' }, // the payout that settled it
        courierPaidAt: { type: Date },
        // ── Courier money as the courier reports it (courier module) ──
        courierOutcome: { type: String, enum: ['', 'delivered', 'partial', 'returned'], default: '' }, // how the courier says it ended
        courierCollected: { type: Number },               // cash the courier says it collected; empty = not reported yet
        courierCodCharge: { type: Number },               // the courier's cash-collection (COD) charge, when reported
        courierBookingAt: { type: Date },                 // lock while a booking is being sent (stops a double parcel)
        courierWarnings: { type: [String], default: undefined }, // what staff were warned of at booking (area, weight)
        parcelWeightKg: { type: Number },                 // parcel weight sent to the courier (or saved at checkout)
        courierCityId: { type: Number },                  // Pathao city the parcel was sent to
        courierZoneId: { type: Number },                  // Pathao zone the parcel was sent to

        note: { type: String, default: '' },
        adminNote: { type: String, default: '' }, // internal note shown/editable on the admin order detail
        // Where the order came from: the website, or taken by hand at the desk (phone / walk-in).
        source: { type: String, enum: ['website', 'manual'], default: 'website' },
        // Sold through a marketplace (Othoba, CartUp…) instead of Karmo's own website.
        vendor: { type: Schema.Types.ObjectId, ref: 'Vendor' },
        vendorName: { type: String, default: '' },
        vendorOrderId: { type: String, default: '', trim: true },
        // Paid before delivery when it is not the full amount; the courier collects the rest.
        advancePaid: { type: Number, default: 0, min: 0 },
        // How the advance came in (Accounts cashbook); empty = not recorded.
        advanceMethod: { type: String, enum: ['cash', 'bkash', 'nagad', 'rocket', 'bank', 'sslcommerz'] },
        // Marketplace orders: who took the customer's money. Empty = the Accounts rule decides
        // (accounts.service vendorCollectsOf); true = the vendor, false = Karmo.
        vendorCollects: { type: Boolean, default: undefined },
        // Marketplace orders: when the vendor's payment for this order was marked received (Accounts › By order).
        vendorPaidAt: { type: Date, default: undefined },
        vendorPaidBy: { type: actorSchema, default: undefined },
        // The vendor's prices, commission and payable, saved (see vendorSnapshotSchema).
        vendorSnapshot: { type: vendorSnapshotSchema, default: undefined, select: false },
        createdBy: { type: actorSchema },
        timeline: { type: [timelineSchema], default: [] },

        // ── Fake-order check (staff only) ──
        risk: { type: riskSchema, default: undefined },
        client: {
            ip: { type: String, default: '' },
            userAgent: { type: String, default: '' },
            device: { type: String, default: '' },   // random id the browser keeps
        },
        // One per checkout attempt: a double click or a resend finds the same order.
        checkoutKey: { type: String },

        // ── Ad tracking (server-side): where the order came from, and what was sent ──
        // See modules/tracking. Website orders only; staff and marketplace orders have none.
        tracking: { type: trackingSchema, default: undefined },

        // ── Order desk paperwork ──
        sms: { type: [smsSchema], default: [] },
        jobs: { type: [jobSchema], default: [] },          // one challan per division
        memo: {
            issuedAt: { type: Date },
            issuedBy: { type: actorSchema },
            reprints: { type: [reprintSchema], default: [] },
        },
    },
    { timestamps: true, toJSON: { virtuals: true } }
);

// Auto-generate order ID
orderSchema.pre('save', async function (next) {
    if (!this.orderId) {
        this.orderId = await nextOrderNo();
    }
    next();
});

// Ad tracking: when staff (or the courier's update) move a saved order to a new status, tell
// modules/tracking after the save — a confirmed cash order becomes a Purchase, a delivered one
// a Delivered event, a returned one a refund. Lazy require: tracking imports this model.
orderSchema.pre('save', function (this: any) {
    // A status change; and a desk order saved already confirmed (its sale may go to Meta).
    this.$locals.trackStatus = (!this.isNew && this.isModified('status')) || (this.isNew && this.source === 'manual') ? this.status : undefined;
});
orderSchema.post('save', function (doc: any) {
    const status = doc.$locals?.trackStatus;
    if (!status) return;
    doc.$locals.trackStatus = undefined;
    try {
        const { onOrderStatus } = require('../tracking/tracking.events');
        onOrderStatus(doc._id, status).catch((e: any) => console.error('[tracking] status:', e?.message || e));
    } catch (e: any) {
        console.error('[tracking] status:', e?.message || e);
    }
});

// Incomplete orders are left out of everything, also when asked for by id, so no screen or
// action meant for orders can touch one. Only a condition that names the status itself
// (INCOMPLETE, ANY_STATUS) or the checkout key gets them.
const namesIncomplete = (v: unknown) => JSON.stringify(v ?? null).includes(`"${INCOMPLETE}"`);
orderSchema.pre(['find', 'findOne', 'countDocuments', 'distinct'] as any, function (this: any) {
    const f = this.getFilter() || {};
    if (f.checkoutKey || namesIncomplete(f)) return;
    this.setQuery({ $and: [f, { status: { $ne: INCOMPLETE } }] });
});
orderSchema.pre('aggregate', function () {
    if (!namesIncomplete(this.pipeline())) this.pipeline().unshift({ $match: { status: { $ne: INCOMPLETE } } });
});

orderSchema.index({ user: 1, status: 1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ 'shippingAddress.phone': 1, createdAt: -1 });
orderSchema.index({ consignmentId: 1 }, { sparse: true });
orderSchema.index({ 'jobs.challanNo': 1 });
orderSchema.index({ 'jobs.units.code': 1 });
orderSchema.index({ 'risk.level': 1, createdAt: -1 });
orderSchema.index({ 'client.ip': 1, createdAt: -1 });
orderSchema.index({ 'client.device': 1, createdAt: -1 });
orderSchema.index({ vendor: 1, vendorOrderId: 1 });
orderSchema.index({ checkoutKey: 1 }, { unique: true, partialFilterExpression: { checkoutKey: { $type: 'string' } } });

export const Order = model('Order', orderSchema);

/** Running numbers (challan series per division). */
const counterSchema = new Schema({ _id: { type: String, required: true }, seq: { type: Number, default: 0 } }, { versionKey: false });
export const Counter = model('Counter', counterSchema);

/**
 * KRM-0001, KRM-0002… from a counter, so two orders placed at the same moment never get
 * the same number. The counter starts after the highest number already in use.
 */
async function nextOrderNo(): Promise<string> {
    const key = 'order-no';
    if (!(await Counter.exists({ _id: key }))) {
        const [top]: any[] = await Order.aggregate([
            { $match: { orderId: /^KRM-\d+$/ } },
            { $project: { n: { $toInt: { $substrCP: ['$orderId', 4, 9] } } } },
            { $sort: { n: -1 } }, { $limit: 1 },
        ]);
        await Counter.updateOne({ _id: key }, { $setOnInsert: { seq: top?.n || 0 } }, { upsert: true }).catch(() => {});
    }
    for (;;) {
        const id = `KRM-${String(await nextInSeries(key, 1)).padStart(4, '0')}`;
        if (!(await Order.exists({ orderId: id, status: ANY_STATUS }))) return id;
    }
}

/** The next number in a series that starts at `start` (M1000, M1001…). Atomic. */
export async function nextInSeries(key: string, start: number): Promise<number> {
    const c: any = await Counter.findOneAndUpdate({ _id: key }, { $inc: { seq: 1 } }, { upsert: true, new: true });
    return start - 1 + c.seq;
}

/**
 * "Send money" (bKash / Nagad / Rocket by hand): the customer typed a transaction ID at
 * checkout, but no one has checked that the money really came (paymentStatus is still
 * pending, or the check failed). Until an admin marks it paid, the courier must collect the
 * whole amount (less any advance). Works on a document or a lean object.
 *   paymentMethod !== 'cod' && paymentDetails.transactionId !== '' && paymentStatus in (pending, failed)
 */
export const sendMoneyUnverified = (o: any): boolean =>
    !!o && o.paymentMethod !== 'cod'
    && !!String(o.paymentDetails?.transactionId || '').trim()
    && ['pending', 'failed'].includes(String(o.paymentStatus || 'pending'));
