import mongoose from "mongoose";
import {timeSlots, legacyTimeSlots} from "../utils/availability.js";


// ======================================================
// FAS 2: SNAPSHOTS AV KUNDVAL
// ======================================================
// Ordern ska bevara de val kunden betalade för även om en
// produkt eller ett tillval senare ändras i adminpanelen.
// Backend beräknar och kontrollerar alltid priser och val.

const MAX_ORDER_CUSTOMIZATION_OPTIONS = 30;

const uniqueOptionSnapshots = (options) => {
  if (options === undefined) return true;
  if (!Array.isArray(options) || options.length > MAX_ORDER_CUSTOMIZATION_OPTIONS) {
    return false;
  }

  const optionIds = options.map((option) =>
    String(option?.optionId || "").toLowerCase()
  );

  return optionIds.every(Boolean) &&
    new Set(optionIds).size === optionIds.length;
};

// En ingrediens som kunden valt att INTE få.
const removedIngredientSnapshotSchema = new mongoose.Schema(
  {
    optionId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100
    }
  },
  { _id: false }
);

// Ett extra tillval med namn, antal och styckpris vid köpet.
const extraSnapshotSchema = new mongoose.Schema(
  {
    optionId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
      validate: {
        validator: Number.isInteger,
        message: "Antalet extra tillval måste vara ett heltal."
      }
    },
    // Pris per tillval exklusive moms. Sätts av backend.
    price: {
      type: Number,
      required: true,
      min: 0,
      max: 100000
    },
    priceIncludingVat: { type: Number, min: 0, max: 106000 }
  },
  { _id: false }
);


/* ======================================================
   MANILA CAFÉ — BUNDLE SNAPSHOTS
   Sparar paketets innehåll och avtalade pris.
   ====================================================== */

const bundleProductSnapshotSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },

    group: {
      type: String,
      required: true,
      enum: ["meal", "dessert", "drink"]
    }
  },
  { _id: false }
);

const bundleSchema = new mongoose.Schema(
  {
    // Kopplar paketet till dess produktrader.
    bundleKey: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },

    type: {
      type: String,
      required: true,
      enum: ["manila-solo"]
    },

    name: {
      type: String,
      required: true,
      default: "Manila Solo"
    },

    quantity: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
      max: 1,
      validate: {
        validator: Number.isInteger,
        message: "Ogiltigt antal paket."
      }
    },

    products: {
      type: [bundleProductSnapshotSchema],
      required: true,

      validate: {
        validator: (products) => {
          if (!Array.isArray(products)) return false;

          const groups = products.map(p => p.group);

          return (
            products.length === 3 &&
            new Set(groups).size === 3 &&
            ["meal", "dessert", "drink"].every(
              group => groups.includes(group)
            ) &&
            new Set(
              products.map(p => String(p.productId))
            ).size === 3
          );
        },
        message:
          "Manila Solo måste innehålla en maträtt, en dessert och en dryck."
      }
    },

    // Paketets avtalade pris inklusive moms.
    // Beräknas och sätts endast av backend.
    priceIncludingVat: {
      type: Number,
      required: true,
      min: 0
    }
  },
  { _id: false }
);


// ======================================================
// ORDER ITEM SCHEMA
// ======================================================

const orderItemSchema = new mongoose.Schema(
  {

    // Anges endast för produkter som ingår i ett paket.
    // Vanliga produkter påverkas inte.
    bundleKey: {
      type: String,
      default: undefined,
      trim: true,
      maxlength: 100
    },


    _id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },


    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },


    // Pris exklusive moms
    price: {
      type: Number,
      required: true,
      min: 0,
      max: 100000
    },

    // Actual immutable customer price per unit. Absent on historic orders.
    priceIncludingVat: { type: Number, min: 0, max: 106000 },


    quantity: {
      type: Number,
      required: true,
      min: 1,
      max: 99,

      validate: {
        validator: Number.isInteger,
        message:
          "Quantity must be a whole number"
      }
    },


    image: {
      type: String,
      default: ""
    },

    // Valfritt för vanliga produkter. Finns endast när kunden
    // har gjort anpassningar av just denna orderrad.
    // Använd explicita nestade paths så att orderController.js
    // kan verifiera schema-stödet före Stripe-betalningen.
    customizations: {
      removedIngredients: {
        type: [removedIngredientSnapshotSchema],
        default: undefined,
        validate: {
          validator: uniqueOptionSnapshots,
          message: "Ogiltiga eller dubbla bortvalda ingredienser."
        }
      },
      extras: {
        type: [extraSnapshotSchema],
        default: undefined,
        validate: {
          validator: uniqueOptionSnapshots,
          message: "Ogiltiga eller dubbla extra tillval."
        }
      }
    }

  },

  {
    _id: false
  }
);


// ======================================================
// CUSTOMER / ADDRESS SCHEMA
// ======================================================

const addressSchema = new mongoose.Schema(
  {

    // ==================================================
    // CUSTOMER INFORMATION
    // ==================================================

    firstName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },

    lastName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254
    },

    phone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30
    },


    // ==================================================
    // DELIVERY ADDRESS
    // ==================================================

    /*
      Dessa fält krävs endast när kunden
      väljer delivery.

      Vid pickup behöver kunden inte
      ange leveransadress.

      Den kontrollen görs i
      orderController.js.
    */

    street: {
      type: String,
      default: "",
      trim: true,
      maxlength: 150
    },

    city: {
      type: String,
      default: "",
      trim: true,
      maxlength: 100
    },

    zipcode: {
      type: String,
      default: "",
      trim: true,
      maxlength: 20
    }

  },

  {
    _id: false
  }
);


// ======================================================
// ORDER SCHEMA
// ======================================================

const orderSchema = new mongoose.Schema(
  {

    // ==================================================
    // USER
    // ==================================================

    /*
      userId är valfritt.

      Inloggad kund:
      userId innehåller kundens MongoDB-ID.

      Gästkund:
      userId blir null.

      Kundens namn, e-post och telefonnummer
      sparas fortfarande i address.
    */

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: false,
      default: null
    },


    // ==================================================
    // PRODUCTS
    // ==================================================

    loyaltyConfig: { type: new mongoose.Schema({ minimumOre: Number, firstCapOre: Number, secondCapOre: Number,
      firstProducts: [mongoose.Schema.Types.ObjectId], secondProducts: [mongoose.Schema.Types.ObjectId]
    }, { _id: false }), default: undefined },
    loyaltyStampState: { type: String, enum: ['none','earned','reversed'], default: 'none' },
    loyaltyStampVersion: { type: Number, min: 0, default: 0 },
    loyaltyImportedAt: { type: Date, default: undefined },
    loyaltyRefunded: { type: Boolean, default: false },
    loyaltyRewardId: { type: mongoose.Schema.Types.ObjectId, default: null },
    loyaltyProductId: { type: mongoose.Schema.Types.ObjectId, default: null },
    loyaltyDiscountAmount: { type: Number, min: 0, default: 0 },
    loyaltyReservationStatus: { type: String, enum: ['none','reserved','used','released'], default: 'none' },
    loyaltyReservedAt: { type: Date, default: null },

    items: {
      type: [orderItemSchema],
      required: true,

      validate: {

        validator: function (items) {

          return (
            Array.isArray(items) &&
            items.length > 0
          );

        },

        message:
          "Order must contain at least one product"

      }
    },


    // ==================================================
    // KITCHEN PROGRESS — SPARAS I MONGODB
    // ==================================================
    // Enhetsnycklar: "radindex:enhetsindex" (t.ex. "0:2").
    // Nycklar måste verifieras mot order.items av serverns controller.
    // Fältet får INTE uppdateras av kundens checkout-endpoints.
    kitchenProgress: {
      checkedUnits: {
        type: [String],
        default: [],
        validate: {
          validator: (keys) => Array.isArray(keys) &&
            keys.length <= 1000 &&
            keys.every(key => /^\d{1,3}:\d{1,3}$/.test(key)) &&
            new Set(keys).size === keys.length,
          message: "Ogiltiga eller dubblerade köksavprickningar."
        }
      },
      packed: { type: Boolean, default: false },
      version: { type: Number, default: 0, min: 0 },
      updatedAt: { type: Date, default: null }
    },

    // ==================================================
    // MANILA CAFÉ — MENU BUNDLES
    // ==================================================

    bundles: {
      type: [bundleSchema],
      default: [],

      validate: {
        validator: (bundles) => {
          if (!Array.isArray(bundles)) return false;

          const keys = bundles.map(
            bundle => String(bundle.bundleKey)
          );

          return new Set(keys).size === keys.length;
        },

        message: "Samma paket-ID förekommer flera gånger."
      }
    },



    // ==================================================
    // FULFILLMENT TYPE
    // ==================================================

    /*
      same-day
      = kunden vill ha ordern idag

      next-day
      = kunden vill ha ordern imorgon

      large-order
      = större beställning,
        minst 48 timmar framåt
    */

    fulfillmentType: {
      type: String,

      enum: [
        "same-day",
        "next-day",
        "large-order"
      ],

      required: true,
      trim: true
    },


    // ==================================================
    // DELIVERY METHOD
    // ==================================================

    /*
      pickup
      = kunden hämtar beställningen

      delivery
      = beställningen levereras
        till kundens adress
    */

    deliveryMethod: {
      type: String,

      enum: [
        "pickup",
        "delivery"
      ],

      default:
        "delivery",

      required: true,

      trim: true
    },


    // ==================================================
    // REQUESTED DATE
    // ==================================================

    requestedDate: {
      type: Date,
      required: true
    },

// ==================================================
// REQUESTED TIME / TIME WINDOW
// ==================================================

/*
  Manila Café öppettider:

  Måndag: Stängt
  Tisdag - torsdag och söndag: 10:00 - 22:00
  Fredag - lördag: 12:00 - 00:00

  Fredagens första bokningsbara intervall börjar 12:40.
  Historiska tidsintervall behålls.

  Tillåtna tider kontrolleras även i
  orderController.js.
*/

requestedTime: {
  type: String,

  enum: [...timeSlots(), ...legacyTimeSlots()],

  required: true,
  trim: true
},


// ETA is an estimate at checkout, not a payment deadline.
etaLeadMinutes: { type:Number, min:0, default:undefined },
etaNeedsReview: { type:Boolean, default:false },

// ==================================================
// DISCOUNT / PROMO CODE
// ==================================================

discountCode: {
  type: String,
  default: null,
  trim: true,
  uppercase: true,
  maxlength: 50
},


discountId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "discount",
  default: null
},


// Rabattbelopp inklusive moms
discountAmount: {
  type: Number,
  default: 0,
  min: 0
},


// Reserved stock is taken from visible sameDayStock BEFORE Stripe Checkout.
// Legacy orders default to none and retain their original paid-time deduction.
stockReservationStatus: {
  type: String,
  enum: ["none", "reserved", "consumed", "released"],
  default: "none"
},
stockReservedAt: { type: Date, default: null },
stockReservationLines: {
  type: [new mongoose.Schema({
    productId: { type: mongoose.Schema.Types.ObjectId, required: true },
    quantity: { type: Number, required: true, min: 1 },
    inventoryEpoch: { type: Number, required: true, min: 0 }
  }, { _id: false })],
  default: []
},

discountReservationStatus: {
  type: String,
  enum: ["none", "reserved", "redeemed", "released"],
  default: "none"
},

discountReservedAt: {
  type: Date,
  default: null
},


// Rabattens typ
discountType: {
  type: String,
  enum: ["percentage", "fixed", null],
  default: null
},

// Rabattens ursprungliga värde
// Exempel: 15 (%) eller 30 (kr)
discountValue: {
  type: Number,
  default: 0,
  min: 0
},

    // ==================================================
    // PRICE EXCLUDING VAT
    // ==================================================

    subtotal: {
      type: Number,
      required: true,
      min: 0
    },


    // ==================================================
    // VAT RATE
    // ==================================================

    vatRate: {
      type: Number,
      required: true,
      default: 6,
      min: 0,
      max: 100
    },


    // ==================================================
    // VAT AMOUNT
    // ==================================================

    vatAmount: {
      type: Number,
      required: true,
      min: 0
    },


    // ==================================================
    // TOTAL INCLUDING VAT
    // ==================================================

    amount: {
      type: Number,
      required: true,
      min: 0
    },


    // Price-policy snapshot, not a stored geocode or route.
    smartDeliverySnapshot: {
      type: new mongoose.Schema({
        tierMaxMeters:{type:Number,required:true,min:1,max:30000},
        minimum:{type:Number,required:true,min:0},
        fee:{type:Number,required:true,min:0},
        freeFrom:{type:Number,default:null,min:0},
        areaId:{type:String,default:undefined},
        areaLabel:{type:String,default:undefined}
      },{_id:false}), default:undefined
    },

    // ==================================================
    // CUSTOMER / DELIVERY INFORMATION
    // ==================================================

    address: {
      type: addressSchema,
      required: true
    },


    // ==================================================
    // ORDER STATUS
    // ==================================================

    // Durable customer push events for every confirmed fulfillment transition.
    customerPushEvents: {type:[new mongoose.Schema({eventId:String,status:String,at:Date},{_id:false})],default:undefined},
    // Latest customer notification, persisted atomically with order status.
    orderStatusNotice: {
      type: new mongoose.Schema({
        eventId: {type:String,required:true}, status: {type:String,required:true},
        attempts: {type:Number,default:0,min:0}, nextAttemptAt: Date,
        sentAt: {type:Date,default:null}, leaseUntil: {type:Date,default:null},
        claimId: {type:String,default:null}, providerId: String
      }, {_id:false}),
      default:null
    },

    // Internal admin planning, independent of payment and fulfillment.
    kitchenPaused: { type: Boolean, default: false },
    workflowVersion: { type: Number, default: 0, min: 0 },

    status: {
      type: String,

      enum: [
        "Inväntar betalning",
        "Betalning mottagen",
        "Betalning mottagen - lagerkontroll krävs",
        "Beställning mottagen",
        "Förbereds",
        "Redo för upphämtning",
        "Upphämtad",
        "På väg",
        "Levererad",
        "Avbruten"
      ],

      default:
        "Inväntar betalning",

      trim: true
    },


    // ==================================================
    // PAYMENT
    // ==================================================

    payment: {
      type: Boolean,
      default: false
    },


    paymentMethod: {
      type: String,
      enum: ["Stripe"],
      default: "Stripe",
      trim: true
    },


    // ==================================================
    // STRIPE CHECKOUT SESSION
    // ==================================================

    mobilePaymentClosedAt: {type:Date,default:undefined},
    mobileCheckoutId: { type: mongoose.Schema.Types.ObjectId, default: undefined },
    stripeSessionId: {
      type: String,
      trim: true,
      default: undefined
    },


    // ==================================================
    // STRIPE PAYMENT INTENT
    // ==================================================

    stripePaymentIntentId: {
      type: String,
      trim: true,
      default: undefined
    },


    // ==================================================
    // PAYMENT PROCESSED DATE
    // ==================================================

    paymentProcessedAt: {
      type: Date,
      default: null
    },


    // ==================================================
    // ORDER CONFIRMATION EMAIL
    // ==================================================

    orderConfirmationEmailSent: {
      type: Boolean,
      default: false
    },

    orderConfirmationEmailSentAt: {
      type: Date,
      default: null
    },

    orderConfirmationEmailId: {
      type: String,
      default: undefined,
      trim: true
    },


    // ==================================================
    // ORDER DATE
    // ==================================================

    date: {
      type: Date,
      default: Date.now
    }

  },

  {
    timestamps: true,
    minimize: false
  }
);


// ======================================================
// INDEXES
// ======================================================

// Kundens senaste orders först.
// Gästorders har userId: null.
orderSchema.index({
  userId: 1,
  createdAt: -1
});

orderSchema.index({ stockReservationStatus: 1, stockReservedAt: 1 });
orderSchema.index({ payment: 1, paymentProcessedAt: 1 });
orderSchema.index({ "orderStatusNotice.nextAttemptAt": 1, "orderStatusNotice.sentAt": 1 });
orderSchema.index({ loyaltyReservationStatus: 1, loyaltyReservedAt: 1 });


// Sortering efter önskat datum
orderSchema.index({
  requestedDate: 1,
  fulfillmentType: 1
});


// Sortering efter avhämtning / leverans
orderSchema.index({
  requestedDate: 1,
  deliveryMethod: 1
});


// Stripe Checkout Session ska endast
// kunna tillhöra en order.
orderSchema.index(
  {
    stripeSessionId: 1
  },
  {
    unique: true,
    sparse: true
  }
);


// Stripe Payment Intent ska endast
// kunna tillhöra en order.
orderSchema.index(
  {
    stripePaymentIntentId: 1
  },
  {
    unique: true,
    sparse: true
  }
);


// ======================================================
// MODEL
// ======================================================

const orderModel =
  mongoose.models.order ||
  mongoose.model(
    "order",
    orderSchema
  );


export default orderModel;
