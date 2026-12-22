import { Schema, model } from 'mongoose';

/**
 * Money a courier paid Karmo: the cash it collected on delivered parcels, less its charges.
 * Steadfast payouts are pulled from its API ("Sync payouts"); Pathao payouts are written
 * in by hand from Pathao's statement. Each settled parcel points back here
 * (order.courierPayout), so "still owed" never counts a parcel twice.
 */
const payoutParcelSchema = new Schema(
    {
        order: { type: Schema.Types.ObjectId, ref: 'Order' },
        orderNo: { type: String, default: '' },
        consignmentId: { type: String, default: '' },
        /** What the courier says it collected on this parcel. */
        cod: { type: Number, default: 0 },
        /** What Karmo expected it to collect (order.courierCollected / courierCod). */
        expected: { type: Number, default: 0 },
        /** expected − cod: more than 0 means the courier paid less than expected. */
        mismatch: { type: Number, default: 0 },
        charge: { type: Number, default: 0 },
        codCharge: { type: Number, default: 0 },
        returnCharge: { type: Number, default: 0 },
        status: { type: String, default: '' },
        /** Already settled by another payout — not marked by this one. */
        conflict: { type: Boolean, default: false },
        /**
         * On a hand-written payout: the Steadfast (API) payout that later settled this same parcel.
         * The API payout is the courier's own record, so the parcel now belongs to it and this
         * payout no longer counts the parcel's money (see supersededNet).
         */
        supersededBy: { type: Schema.Types.ObjectId, ref: 'CourierPayout' },
    },
    { _id: false },
);

const courierPayoutSchema = new Schema(
    {
        carrier: { type: String, enum: ['pathao', 'steadfast'], required: true },
        source: { type: String, enum: ['api', 'manual'], default: 'manual' },
        /** The courier's own id for the payout (Steadfast payment id, Pathao invoice no). */
        reference: { type: String, default: '' },
        paidAt: { type: Date, required: true },
        /** What reached the bank / bKash — net of charges. */
        amount: { type: Number, required: true, min: 0 },
        codTotal: { type: Number, default: 0 },
        chargeTotal: { type: Number, default: 0 },
        /** What Karmo expected the courier to collect on these parcels. */
        expectedTotal: { type: Number, default: 0 },
        /** Σ parcel mismatch (expected − collected); more than 0 = courier collected less. */
        mismatchTotal: { type: Number, default: 0 },
        /** (codTotal − chargeTotal) − amount; more than 0 = less money arrived than the parcels add up to. */
        shortfall: { type: Number, default: 0 },
        /** Order numbers this payout lists that another payout had already settled. */
        conflicts: { type: [String], default: [] },
        /** Every parcel it lists was already settled by another payout: the same money entered twice, left out of totals. */
        duplicateOf: { type: Schema.Types.ObjectId, ref: 'CourierPayout' },
        /**
         * Hand-written payout only: Σ net (cash − charges) of its parcels a synced API payout took
         * over. It counts amount − supersededNet in every total (0 once all its parcels are taken).
         */
        supersededNet: { type: Number, default: 0 },
        /** The API payouts that took over some of this payout's parcels. */
        supersededBy: { type: [Schema.Types.ObjectId], ref: 'CourierPayout', default: [] },
        /** API payout only: parcels it took over from hand-written payouts (shown on the payouts page). */
        takenOver: {
            type: [{ _id: false, payout: { type: Schema.Types.ObjectId, ref: 'CourierPayout' }, reference: String, orderNos: [String], net: Number }],
            default: [],
        },
        parcels: { type: [payoutParcelSchema], default: [] },
        note: { type: String, default: '' },
        createdBy: { id: { type: Schema.Types.ObjectId, ref: 'User' }, name: String, role: String },
    },
    { timestamps: true },
);

courierPayoutSchema.index({ carrier: 1, reference: 1 });
// One record per courier payout pulled from an API: two syncs at once can never add it twice.
courierPayoutSchema.index({ carrier: 1, source: 1, reference: 1 }, { unique: true, partialFilterExpression: { source: 'api' }, name: 'api_payout_unique' });
courierPayoutSchema.index({ paidAt: -1 });

export const CourierPayout = model('CourierPayout', courierPayoutSchema);
