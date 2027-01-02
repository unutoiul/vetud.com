import {
  authenticate,
  configureStoreSearch,
  defineMiddlewares,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { StoreContactSchema } from "./store/contact/validators"
import { StoreNewsletterSchema, StoreNewsletterUnsubscribeSchema } from "./store/newsletter/validators"
import { CustomerOrderQuery, CustomerOrdersQuery } from "./store/account/orders/validators"
import { StoreGuestOrderAccountSchema } from "./store/guest-orders/[id]/account/validators"
import { StorePlacedHereAddressesSchema } from "./store/guest-orders/addresses/validators"
import { AdminCreateStorewideSale, AdminUpdateStorewideSale } from "./admin/storewide-sales/validators"
import { AdminSetFreeShipping } from "./admin/free-shipping/validators"
import { AdminCreateOrderLink } from "./admin/order-links/validators"
import { cartOwnerGuardRoutes, requireCartOwner } from "./cart-owner-guards"
import * as cartQueryConfig from "@medusajs/medusa/api/store/carts/query-config"
import { StoreGetCartsCart } from "@medusajs/medusa/api/store/carts/validators"
import { StoreSetCartDeliveryAddressSchema } from "./store/carts/[id]/delivery-address/validators"
import { ambossGuardRoutes, prepareAmbossSession } from "./amboss-guards"
import { cartBillingRoutes } from "./cart-billing"
import { accountEmailGuardRoutes } from "./account-email-guard"
import { checkoutEmailGuardRoutes } from "./checkout-email-guard"
import { StoreSetCheckoutEmailSchema } from "./store/carts/[id]/contact/validators"
import { StoreAddKitSchema } from "./store/carts/[id]/kit/validators"
import { StoreSignInCodeSchema } from "./store/sign-in-code/validators"
import { requireBeslimnowSecret } from "./beslimnow/guard"
import { BeslimnowOrderSchema } from "./beslimnow/orders/validators"
import { BeslimnowOrderUpdateSchema } from "./beslimnow/orders/[order_number]/validators"
import { BeslimnowSubscriberSchema } from "./beslimnow/subscribers/validators"
import { BeslimnowInvoiceSchema } from "./beslimnow/amboss/invoices/validators"
import { BeslimnowReceiptSchema } from "./beslimnow/orders/[order_number]/receipts/validators"
import { StoreReceiptOrderSchema, StoreUploadReceiptSchema } from "./store/payment-receipts/validators"

export default defineMiddlewares({
  routes: [
    ...cartOwnerGuardRoutes,
    ...checkoutEmailGuardRoutes,
    ...accountEmailGuardRoutes,
    ...ambossGuardRoutes,
    ...cartBillingRoutes,
    {
      method: ["POST"],
      matcher: "/store/payment-collections/:id/payment-sessions",
      middlewares: [
        authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true }),
        prepareAmbossSession,
      ],
    },
    {
      // Whether this checkout may pay with Cash App (US deliveries; testers only in sandbox).
      method: ["GET"],
      matcher: "/store/carts/:id/amboss-config",
      middlewares: [authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true }), requireCartOwner],
    },
    {
      // The delivery address for any country we sell to; the cart keeps the shopper's currency.
      method: ["POST"],
      matcher: "/store/carts/:id/delivery-address",
      middlewares: [
        authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true }),
        requireCartOwner,
        validateAndTransformBody(StoreSetCartDeliveryAddressSchema),
        validateAndTransformQuery(StoreGetCartsCart, cartQueryConfig.retrieveTransformQueryConfig),
      ],
    },
    {
      // The guest checkout's Contact step: any email works; a member's email files the order in that account.
      method: ["POST"],
      matcher: "/store/carts/:id/contact",
      middlewares: [
        authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true }),
        requireCartOwner,
        validateAndTransformBody(StoreSetCheckoutEmailSchema),
        validateAndTransformQuery(StoreGetCartsCart, cartQueryConfig.retrieveTransformQueryConfig),
      ],
    },
    {
      // "Build your own kit": every vial and supply of the kit in one request.
      method: ["POST"],
      matcher: "/store/carts/:id/kit",
      middlewares: [
        validateAndTransformBody(StoreAddKitSchema),
        validateAndTransformQuery(StoreGetCartsCart, cartQueryConfig.retrieveTransformQueryConfig),
      ],
    },
    {
      // Customers sign in with an emailed code; this sends it (POST /auth/customer/email-code checks it).
      method: ["POST"],
      matcher: "/store/sign-in-code",
      middlewares: [validateAndTransformBody(StoreSignInCodeSchema)],
    },
    {
      // After a guest order: make the account (first code sign-in) or add the order to the member's.
      method: ["POST"],
      matcher: "/store/guest-orders/:id/account",
      middlewares: [
        authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true, allowUnregistered: true }),
        validateAndTransformBody(StoreGuestOrderAccountSchema),
      ],
    },
    {
      // Checkout fills in a returning guest's address, in the browser that placed the earlier order.
      method: ["POST"],
      matcher: "/store/guest-orders/addresses",
      middlewares: [validateAndTransformBody(StorePlacedHereAddressesSchema)],
    },
    {
      // The same for someone signed in, from all their orders.
      method: ["GET"],
      matcher: "/store/account/past-addresses",
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      method: ["GET"],
      matcher: "/store/account/orders",
      middlewares: [
        authenticate("customer", ["session", "bearer"]),
        validateAndTransformQuery(CustomerOrdersQuery, { isList: true, defaults: [] }),
      ],
    },
    {
      method: ["GET"],
      matcher: "/store/account/orders/:id",
      middlewares: [
        authenticate("customer", ["session", "bearer"]),
        validateAndTransformQuery(CustomerOrderQuery, { isList: false, defaults: [] }),
      ],
    },
    {
      // Medusa narrows the product index to published products in the key's sales channels.
      method: ["POST"],
      matcher: "/store/search",
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            products: true,
          },
        }),
      ],
    },
    {
      method: ["POST"],
      matcher: "/store/contact",
      middlewares: [validateAndTransformBody(StoreContactSchema)],
    },
    {
      method: ["POST"],
      matcher: "/store/newsletter",
      middlewares: [validateAndTransformBody(StoreNewsletterSchema)],
    },
    {
      method: ["POST"],
      matcher: "/store/newsletter/unsubscribe",
      middlewares: [validateAndTransformBody(StoreNewsletterUnsubscribeSchema)],
    },
    {
      // Paying by Wise or bank transfer: the receipt page reads the order (amount, reference)...
      method: ["POST"],
      matcher: "/store/payment-receipts/order",
      middlewares: [
        authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true }),
        validateAndTransformBody(StoreReceiptOrderSchema),
      ],
    },
    {
      // ...and the buyer uploads the receipt (a photo or a PDF, up to 8 MB, sent as base64).
      method: ["POST"],
      matcher: "/store/payment-receipts",
      bodyParser: { sizeLimit: "12mb" },
      middlewares: [
        authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true }),
        validateAndTransformBody(StoreUploadReceiptSchema),
      ],
    },
    {
      // The BeSlimNow pen page (be-slim-now/, on Vercel) saves its orders and pop-up signups here.
      method: ["POST"],
      matcher: "/beslimnow/orders",
      middlewares: [requireBeslimnowSecret, validateAndTransformBody(BeslimnowOrderSchema)],
    },
    {
      // Its payment page reads an order back, and its payment webhook records what was paid.
      method: ["GET"],
      matcher: "/beslimnow/orders/:order_number",
      middlewares: [requireBeslimnowSecret],
    },
    {
      method: ["POST"],
      matcher: "/beslimnow/orders/:order_number",
      middlewares: [requireBeslimnowSecret, validateAndTransformBody(BeslimnowOrderUpdateSchema)],
    },
    {
      method: ["POST"],
      matcher: "/beslimnow/subscribers",
      middlewares: [requireBeslimnowSecret, validateAndTransformBody(BeslimnowSubscriberSchema)],
    },
    {
      // Its order page: the Wise receipts a buyer sent, and a new one (base64, up to 8 MB).
      method: ["GET"],
      matcher: "/beslimnow/orders/:order_number/receipts",
      middlewares: [requireBeslimnowSecret],
    },
    {
      method: ["POST"],
      matcher: "/beslimnow/orders/:order_number/receipts",
      bodyParser: { sizeLimit: "12mb" },
      middlewares: [requireBeslimnowSecret, validateAndTransformBody(BeslimnowReceiptSchema)],
    },
    {
      // Its order form checks a typed discount code against Medusa promotions (lib/promo-codes.ts).
      method: ["GET"],
      matcher: "/beslimnow/promotions/:code",
      middlewares: [requireBeslimnowSecret],
    },
    {
      // Amboss for its order page: whether a buyer may use it, and their invoices (keys stay here).
      method: ["GET"],
      matcher: "/beslimnow/amboss/*",
      middlewares: [requireBeslimnowSecret],
    },
    {
      method: ["POST"],
      matcher: "/beslimnow/amboss/invoices",
      middlewares: [requireBeslimnowSecret, validateAndTransformBody(BeslimnowInvoiceSchema)],
    },
    {
      // Admin > Order links: a ready-made cart for a customer who ordered on WhatsApp.
      method: ["POST"],
      matcher: "/admin/order-links",
      middlewares: [validateAndTransformBody(AdminCreateOrderLink)],
    },
    {
      method: ["POST"],
      matcher: "/admin/free-shipping",
      middlewares: [validateAndTransformBody(AdminSetFreeShipping)],
    },
    {
      method: ["POST"],
      matcher: "/admin/storewide-sales",
      middlewares: [validateAndTransformBody(AdminCreateStorewideSale)],
    },
    {
      method: ["POST"],
      matcher: "/admin/storewide-sales/:id",
      middlewares: [validateAndTransformBody(AdminUpdateStorewideSale)],
    },
  ],
})
