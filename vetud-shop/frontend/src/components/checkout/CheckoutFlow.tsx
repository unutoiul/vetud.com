"use client"
import { useContentTranslator } from "@/i18n/use-content-translator"

import type { HttpTypes } from "@medusajs/types"
import { useLocale, useTranslations } from "next-intl"
import { translateAction } from "@/i18n/actions"
import { getCountryRules } from "@/i18n/config"
import {
  normalizeAddress,
  formatAddressLines,
  sameAddress,
  inferAddressCountry,
  changeAddressCountry,
} from "@/lib/address"
import Icon, {
  type IconName,
  LockIcon as LockOutlinedIcon,
  ArrowUpRightIcon as NorthEastIcon,
} from "@/components/brand/Icon"
import Accordion from "@mui/material/Accordion"
import AccordionDetails from "@mui/material/AccordionDetails"
import AccordionSummary from "@mui/material/AccordionSummary"
import Alert from "@mui/material/Alert"
import Box from "@mui/material/Box"
import Button from "@mui/material/Button"
import Checkbox from "@mui/material/Checkbox"
import Chip from "@mui/material/Chip"
import CircularProgress from "@mui/material/CircularProgress"
import FormControlLabel from "@mui/material/FormControlLabel"
import Grid from "@mui/material/Grid"
import Paper from "@mui/material/Paper"
import Radio from "@mui/material/Radio"
import RadioGroup from "@mui/material/RadioGroup"
import Skeleton from "@mui/material/Skeleton"
import Stack from "@mui/material/Stack"
import TextField from "@mui/material/TextField"
import Typography from "@mui/material/Typography"
import { useRouter } from "next/navigation"
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { MAKEPAY_PROVIDER_ID, MAKEPAY_STORAGE, readMakePayRedirect } from "@/lib/makepay"
import { AMBOSS_PAY_LINK, AMBOSS_PROVIDER_ID, readAmbossRedirect, type AmbossConfig } from "@/lib/amboss"
import { SITE } from "@/lib/config"
import { sdk } from "@/lib/medusa/sdk"
import { useMoney } from "@/lib/money"
import { arrivalDates, hasShippingPrice, worthOffering } from "@/lib/shipping"
import { transitDays, type DayRange } from "@/lib/carriers"
import { serializeOrderReceipt } from "@/lib/order-receipt"
import { rememberPlacedOrder } from "@/lib/past-orders"
import { isOfferedPaymentProvider } from "@/lib/payment-providers"
import { AuthPanel } from "../account/AccountPage"
import { useAccount } from "../account/AccountProvider"
import { ButtonLink } from "../common/links"
import { CART_FIELDS, useStore } from "../store/StoreProvider"
import AddressFields, { toAddressValues, validateAddress, type AddressValues } from "./AddressFields"
import CarrierLogos from "./CarrierLogos"
import CheckoutOrderSummary from "./CheckoutOrderSummary"
import { CashAppLogo } from "./CashAppLogo"
import { usePastAddresses } from "./use-past-addresses"
import { WiseCheckoutNote, WiseLogo } from "./WisePayment"
import { brand } from "@/theme/tokens"

/** Display labels are translated without changing payment provider identifiers. */
const PAYMENT_LABELS: Record<
  string,
  { title: string; titleKey?: "payBank" | "payCrypto"; description: string; icon?: IconName }
> = {
  pp_system_default: {
    icon: "bank",
    title: "Wise or bank transfer",
    description:
      "Pay with Wise by QR code or link after you place your order, then upload your receipt. Stock is reserved while we wait for your payment.",
  },
  [AMBOSS_PROVIDER_ID]: {
    icon: "coin",
    title: "Cash App",
    description:
      "Place your order, then scan the code on the secure payment page with Cash App. Your order is confirmed as soon as your payment arrives.",
  },
  [MAKEPAY_PROVIDER_ID]: {
    icon: "coin",
    title: "Pay with cryptocurrency",
    titleKey: "payCrypto",
    description:
      "Place your order, then pay on MakePay's secure hosted page. Your order is confirmed as soon as the network confirms your payment.",
  },
}
/** Providers whose session is bound to one amount, so choosing them always starts a fresh session. */
function needsFreshSession(providerId: string) {
  return providerId === MAKEPAY_PROVIDER_ID || providerId === AMBOSS_PROVIDER_ID
}

/**
 * Hosted payment pages (MakePay, Amboss) are prepared when the shopper presses pay, not when the
 * method is chosen: no waiting after a click, and no payment page opened at the provider for
 * every checkout visit.
 */
function preparedOnPay(providerId: string) {
  return providerId === MAKEPAY_PROVIDER_ID || providerId === AMBOSS_PROVIDER_ID
}

/** The payment method this browser used last, offered first next time (a convenience only). */
const PAYMENT_MEMORY = "vetud_payment_method"
function rememberedPayment() {
  try {
    return window.localStorage.getItem(PAYMENT_MEMORY) ?? ""
  } catch {
    return ""
  }
}
/**
 * The payment method the shop picked when it made this cart as an order link (Admin > Order links).
 * It's only where the checkout starts: the customer can still choose another method.
 */
function orderLinkPayment(cart: HttpTypes.StoreCart) {
  const id = cart.metadata?.order_link_payment
  return typeof id === "string" ? id : ""
}
function rememberPayment(providerId: string) {
  try {
    window.localStorage.setItem(PAYMENT_MEMORY, providerId)
  } catch {
    // Private windows and blocked storage simply don't remember.
  }
}

/**
 * The backend's answer when a signed-out shopper uses a cart that belongs to a member account
 * (validateCartOwner). For a guest, these checkout routes answer 401 for nothing else.
 */
function isMemberCartError(error: unknown) {
  return Boolean(error && typeof error === "object" && (error as { status?: unknown }).status === 401)
}

function errorMessage(error: unknown) {
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message)
  return "Something went wrong. Please try again."
}

function countryName(code: string | null | undefined, locale: string) {
  return code && /^[a-z]{2}$/i.test(code)
    ? (new Intl.DisplayNames([locale], { type: "region" }).of(code.toUpperCase()) ?? code.toUpperCase())
    : ""
}

/** "Standard delivery" or "Express delivery" in the shopper's language, else the option's own name. */
function deliveryName(
  option: HttpTypes.StoreCartShippingOption,
  t: (key: "standardName" | "expressName") => string,
): string {
  const code = optionType(option)?.code
  return code === "standard" ? t("standardName") : code === "express" ? t("expressName") : (option.name ?? "")
}

type OptionType = { code?: string | null; description?: string | null }
const optionType = (option: HttpTypes.StoreCartShippingOption) => (option as { type?: OptionType }).type

/** Delivery days stated on the shipping option, e.g. "3–5 business days." */
function deliveryDays(description?: string | null) {
  const match = description?.match(/(\d+)\s*(?:[–-]\s*(\d+)\s*)?business days?/i)
  return match ? { min: Number(match[1]), max: Number(match[2] ?? match[1]) } : null
}

/** An option's days to the cart's country: the carrier's published time, else the option's own text. */
function optionDays(option: HttpTypes.StoreCartShippingOption, country: string | null | undefined) {
  const type = optionType(option)
  return transitDays(country, type?.code) ?? deliveryDays(type?.description)
}

/** The options worth showing for the cart's country: no Express that arrives no sooner than Standard. */
function offeredOptions(list: HttpTypes.StoreCartShippingOption[], country: string | null | undefined) {
  return worthOffering(
    list.map((option) => ({ id: option.id, amount: Number(option.amount), days: optionDays(option, country), option })),
  ).map(({ option }) => option)
}

/** The arrival window in the shopper's own date format, packing days included, e.g. "Thu, 6 Nov – Mon, 10 Nov". */
function arrivalWindow(days: DayRange | null, locale: string) {
  if (!days) return null
  const { first, last } = arrivalDates(days)
  return new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short" }).formatRange(first, last)
}

function selectableSx(selected: boolean) {
  return {
    display: "grid",
    gridTemplateColumns: "auto minmax(0, 1fr)",
    minWidth: 0,
    overflowWrap: "anywhere",
    alignItems: "center",
    gap: 1,
    width: "100%",
    border: "1px solid",
    borderColor: selected ? "secondary.main" : "brand.lineStrong",
    bgcolor: selected ? brand.slate50 : brand.white,
    borderRadius: 2.5,
    p: 1.5,
    pr: 2,
    cursor: "pointer",
    transition: "border-color .15s, background-color .15s",
    "&:hover": { borderColor: "secondary.main" },
    "&:focus-within": { outline: "2px solid", outlineColor: "secondary.main", outlineOffset: 2 },
  } as const
}

export default function CheckoutFlow() {
  return (
    <Suspense fallback={<Skeleton variant="rounded" height={420} />}>
      <CheckoutContent />
    </Suspense>
  )
}

function CheckoutContent() {
  const ct = useContentTranslator()
  const act = useTranslations("Actions")
  const { cart, cartReady } = useStore()
  const { customer, loading: accountLoading } = useAccount()
  const [placed, setPlaced] = useState<PlacedOrder | null>(null)

  // Next keeps a page's state after you leave it (Activity), so without this a later visit to the
  // checkout would still say "Order placed" and never move on.
  useLayoutEffect(() => () => setPlaced(null), [])

  if (placed) return <OrderPlaced {...placed} />

  if (!cartReady || accountLoading) {
    return <Skeleton variant="rounded" height={420} />
  }

  if (!cart || !cart.items?.length) {
    return (
      <Stack spacing={2} sx={{ py: 6, alignItems: "flex-start" }}>
        <Typography variant="h4" component="h2">
          {ct("Your cart is empty.")}
        </Typography>
        <ButtonLink href="/shop" variant="contained" endIcon={<NorthEastIcon />}>
          {act("shopCatalog")}
        </ButtonLink>
      </Stack>
    )
  }

  // Guests order with just an email (owner request 2026-11-17); members are signed in.
  // Signing in part-way through starts the form afresh for the member.
  return <Checkout key={customer?.id ?? "guest"} cart={cart} customer={customer ?? null} onPlaced={setPlaced} />
}

/** Where a placed order goes next: the payment provider's own page when there is one, else its confirmation. */
type PlacedOrder = { confirmation: string; payment?: string }

/**
 * Shown for the moment between placing the order and the next page. It never depends on that page
 * opening by itself: a slow one gets a button, and the confirmation is then loaded as a full page.
 */
function OrderPlaced({ confirmation, payment }: PlacedOrder) {
  const ct = useContentTranslator()
  const [slow, setSlow] = useState(false)

  // The long checkout has just become one line; from the button at its end, only the footer would be in view.
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" })
  }, [])

  useEffect(() => {
    const offer = window.setTimeout(() => setSlow(true), 3000)
    // A payment page that is still loading is left alone: asking for it again would start it over.
    const reload = payment ? undefined : window.setTimeout(() => window.location.replace(confirmation), 8000)
    // Back from the payment page can restore this screen exactly as it was left.
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.replace(confirmation)
    }
    window.addEventListener("pageshow", restored)
    return () => {
      window.clearTimeout(offer)
      window.clearTimeout(reload)
      window.removeEventListener("pageshow", restored)
    }
  }, [confirmation, payment])

  return (
    <Stack spacing={2} role="status" sx={{ py: 8, alignItems: "center", textAlign: "center" }}>
      <CircularProgress color="secondary" />
      <Typography>
        {ct(payment ? "Order placed. Opening the payment page…" : "Order placed. Opening your confirmation…")}
      </Typography>
      {slow ? (
        <Button component="a" href={payment ?? confirmation} variant="contained">
          {ct(payment ? "Open the payment page" : "See your order")}
        </Button>
      ) : null}
    </Stack>
  )
}

function Checkout({
  cart,
  customer,
  onPlaced,
}: {
  cart: HttpTypes.StoreCart
  customer: HttpTypes.StoreCustomer | null
  onPlaced: (order: PlacedOrder) => void
}) {
  const ct = useContentTranslator()
  const act = useTranslations("Actions")
  const t = useTranslations("Checkout")
  const locale = useLocale()
  const money = useMoney()
  const router = useRouter()
  const { setCart, clearCart, linkCustomerCart, restartCart, isCurrentCart, deliveryCountries, countryCode } =
    useStore()
  // Delivery goes anywhere in the world, not only to the countries the site is set up for.
  const countries = useMemo(
    () => deliveryCountries.map((code) => ({ code, name: code.toUpperCase() })),
    [deliveryCountries],
  )
  const { createAddress, updateAddress, captureSession } = useAccount()
  const { pastAddresses, forget: forgetPastAddresses } = usePastAddresses(customer?.id, cart.email)
  const [busy, setBusy] = useState(false)
  // Only placing the order locks the delivery and payment choices. A choice made while something else
  // is being saved shows at once and is applied when that's done (the effects below).
  const [placing, setPlacing] = useState(false)
  const [pickedDelivery, setPickedDelivery] = useState("")
  const [addressEditing, setAddressEditing] = useState(false)
  const busyRef = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const errorRef = useRef<HTMLDivElement>(null)
  // Each list remembers what it was loaded for, so a stale list is never shown or acted on.
  const [loadedOptions, setLoadedOptions] = useState<{ key: string; list: HttpTypes.StoreCartShippingOption[] } | null>(
    null,
  )
  const [loadedProviders, setLoadedProviders] = useState<{
    key: string
    list: HttpTypes.StorePaymentProvider[]
  } | null>(null)
  const sessions = cart.payment_collection?.payment_sessions ?? []
  // The customer's own pick first, then the one the shop chose for an order link, then this browser's last.
  const [wantedProvider, setWantedProvider] = useState(
    () => sessions[0]?.provider_id || orderLinkPayment(cart) || rememberedPayment(),
  )
  const attempted = useRef({ delivery: "", payment: "" })

  // A member's cart is linked to their account first; a guest's cart is just refreshed.
  const syncCart = async () => {
    if (customer) return linkCustomerCart()
    const { cart: fresh } = await sdk.store.cart.retrieve(cart.id, { fields: CART_FIELDS })
    setCart(fresh)
    return fresh
  }

  const currency = cart.currency_code
  const address = cart.shipping_address
  const hasAddress = Boolean(
    cart.email &&
    address?.address_1 &&
    countries.some((country) => country.code === address.country_code?.toLowerCase()) &&
    !Object.keys(validateAddress(toAddressValues(address))).length,
  )
  const method = cart.shipping_methods?.[0]
  const hasDelivery = hasAddress && Boolean(method)
  const addressKey = [address?.country_code, address?.postal_code, address?.address_1].join("|")
  const optionsKey = [cart.id, cart.region_id, addressKey, cart.item_total].join("|")
  // The email too: Cash App can be limited to test checkouts (AMBOSS_TEST_EMAILS). The delivery
  // country too: Cash App (Amboss) is for US deliveries only.
  const providersKey = [cart.id, cart.region_id, cart.currency_code, cart.email, address?.country_code].join("|")
  const options = useMemo(
    () => (loadedOptions?.key === optionsKey ? offeredOptions(loadedOptions.list, address?.country_code) : null),
    [loadedOptions, optionsKey, address?.country_code],
  )
  const providers = loadedProviders?.key === providersKey ? loadedProviders.list : null
  const onlyProvider = providers?.length === 1 ? providers[0].id : ""
  const chosenProvider = providers?.some((provider) => provider.id === wantedProvider) ? wantedProvider : onlyProvider
  const activeSession = sessions.find((session) => session.provider_id === chosenProvider)

  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: "center", behavior: "smooth" })
  }, [error])

  // Delivery options depend on the destination, so they reload when the address changes.
  useEffect(() => {
    if (!hasAddress) return
    let cancelled = false
    sdk.store.fulfillment
      .listCartOptions({ cart_id: cart.id })
      .then(({ shipping_options }) => {
        if (!cancelled) setLoadedOptions({ key: optionsKey, list: shipping_options.filter(hasShippingPrice) })
      })
      .catch((err) => {
        if (cancelled) return
        setLoadedOptions({ key: optionsKey, list: [] })
        setError(errorMessage(err))
      })
    return () => {
      cancelled = true
    }
  }, [hasAddress, cart.id, optionsKey])

  useEffect(() => {
    if (!hasDelivery) return
    let cancelled = false
    Promise.all([
      sdk.store.payment.listPaymentProviders({ region_id: cart.region_id ?? "" }),
      sdk.client
        .fetch<AmbossConfig>(`/store/carts/${encodeURIComponent(cart.id)}/amboss-config`, {
          method: "GET",
          cache: "no-store",
        })
        .catch(() => null),
    ])
      .then(([{ payment_providers }, amboss]) => {
        if (cancelled) return
        setLoadedProviders({
          key: providersKey,
          list: payment_providers.filter((provider) => isOfferedPaymentProvider(provider.id, { amboss })),
        })
      })
      .catch((err) => {
        if (cancelled) return
        setLoadedProviders({ key: providersKey, list: [] })
        setError(errorMessage(err))
      })
    return () => {
      cancelled = true
    }
  }, [hasDelivery, cart.id, cart.region_id, cart.currency_code, providersKey])

  const guard = async (task: (assertCurrent: () => void) => Promise<void>) => {
    if (busyRef.current) return false
    busyRef.current = true
    const assertSession = captureSession()
    const assertCurrent = () => {
      assertSession()
      if (!isCurrentCart(cart.id)) throw new Error("Your cart changed. Please return to checkout.")
    }
    setBusy(true)
    setError(null)
    try {
      assertCurrent()
      await task(assertCurrent)
      return true
    } catch (err) {
      if (!customer && isMemberCartError(err)) await moveToGuestCart()
      else setError(errorMessage(err))
      return false
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  const postContact = async (cartId: string, email: string) => {
    const result = await sdk.client.fetch<{ cart?: HttpTypes.StoreCart }>(`/store/carts/${cartId}/contact`, {
      method: "POST",
      body: { email },
      query: { fields: CART_FIELDS },
    })
    if (!result.cart) throw new Error("We couldn't save your email. Please try again.")
    return result.cart
  }

  // A guest's first step: the email the confirmation goes to, and all a guest needs to order (owner,
  // 2026-11-20), even an email a member account uses. Saving it also marks the checkout as started.
  const saveContact = (email: string) =>
    guard(async (assertCurrent) => {
      const saved = await postContact(cart.id, email)
      assertCurrent()
      setCart(saved)
    })

  // A basket that belongs to a member account (saved by an older checkout) needs that member signed
  // in. The email is all a guest needs, so the basket moves to a new guest cart with the same items
  // and codes, and the email comes along. Only the delivery details are asked again.
  const moveToGuestCart = async () => {
    const email = cart.email
    try {
      const fresh = await restartCart()
      if (email) setCart(await postContact(fresh.id, email))
      setError(ct("We moved your basket to a new checkout. Check your delivery details and continue."))
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const saveAddress = (body: AddressBody) =>
    guard(async (assertCurrent) => {
      await syncCart()
      assertCurrent()
      const { saveToAccount, savedAddressId, makeDefault, quiet, email: nextEmail, ...addresses } = body
      if (nextEmail && nextEmail !== cart.email) {
        await sdk.store.cart.update(cart.id, { email: nextEmail })
        assertCurrent()
      }
      // Any country we sell to, in the currency the shopper chose: the cart keeps its currency.
      const { cart: updated } = await sdk.client.fetch<{ cart: HttpTypes.StoreCart }>(
        `/store/carts/${cart.id}/delivery-address`,
        {
          method: "POST",
          body: addresses,
          query: { fields: CART_FIELDS },
        },
      )
      assertCurrent()
      setCart(updated)
      if (saveToAccount && customer) {
        const first = !customer.addresses?.length
        const saving = savedAddressId
          ? updateAddress(savedAddressId, {
              ...body.shipping_address,
              ...(makeDefault ? { is_default_shipping: true } : {}),
            })
          : createAddress({
              ...body.shipping_address,
              address_name: body.shipping_address.address_1,
              ...(first || makeDefault ? { is_default_shipping: true } : {}),
            })
        // A correction we made ourselves never holds up the order: the order already has the address.
        if (quiet) void saving.catch(() => undefined)
        else {
          await saving
          assertCurrent()
        }
      }
    })

  const saveDelivery = async (optionId: string) => {
    const saved = await guard(async (assertCurrent) => {
      const { cart: updated } = await sdk.store.cart.addShippingMethod(
        cart.id,
        { option_id: optionId },
        { fields: CART_FIELDS },
      )
      assertCurrent()
      // The payment is prepared again after any change, even back to a total it was prepared for before.
      attempted.current.payment = ""
      setCart(updated)
    })
    // Show what the cart really has again, unless the shopper has picked another one meanwhile.
    if (!saved) setPickedDelivery((picked) => (picked === optionId ? "" : picked))
  }

  const chooseDelivery = (optionId: string) => {
    attempted.current.delivery = ""
    setPickedDelivery(optionId)
  }

  const preparePayment = async (providerId: string, assertCurrent: () => void) => {
    const checkoutCart = await syncCart()
    assertCurrent()
    const existing = checkoutCart.payment_collection?.payment_sessions?.find(
      (session) => session.provider_id === providerId,
    )
    if (needsFreshSession(providerId) || !existing) {
      await sdk.store.payment.initiatePaymentSession(checkoutCart, {
        provider_id: providerId,
        data:
          providerId === MAKEPAY_PROVIDER_ID && checkoutCart.email ? { customer_email: checkoutCart.email } : undefined,
      })
      assertCurrent()
    }
    const { cart: updated } = await sdk.store.cart.retrieve(cart.id, { fields: CART_FIELDS })
    assertCurrent()
    setCart(updated)
    return updated
  }

  const startPayment = (providerId: string) => {
    attempted.current.payment = `${providerId}:${cart.total}`
    return guard(async (assertCurrent) => {
      await preparePayment(providerId, assertCurrent)
    })
  }

  const choosePayment = (providerId: string) => {
    attempted.current.payment = ""
    setWantedProvider(providerId)
    rememberPayment(providerId)
  }

  // The shopper's own pick, else the cart's delivery, else the cheapest one once the destination is known. A saved
  // cart's delivery is chosen again when it's no longer offered or its price has changed since (free
  // delivery reached, new rates), so the total always matches the price shown beside it.
  const cheapest = options?.length
    ? options.reduce((best, option) => (Number(option.amount) < Number(best.amount) ? option : best))
    : null
  const wantedDelivery =
    options?.find((option) => option.id === pickedDelivery) ??
    options?.find((option) => option.id === method?.shipping_option_id) ??
    cheapest
  // The total is about to change, so the order can't be placed until the cart has the chosen delivery.
  const deliveryChanging = Boolean(wantedDelivery && wantedDelivery.id !== method?.shipping_option_id)
  useEffect(() => {
    if (!hasAddress || !wantedDelivery || busyRef.current) return
    if (method?.shipping_option_id === wantedDelivery.id && Number(method.amount) === Number(wantedDelivery.amount))
      return
    const key = [cart.id, addressKey, wantedDelivery.id, wantedDelivery.amount].join(":")
    if (attempted.current.delivery === key) return
    attempted.current.delivery = key
    void saveDelivery(wantedDelivery.id)
  })

  // Prepares the chosen payment method, or the only one. A changed total voids the payment session,
  // so it's prepared again for the new amount. A delivery being saved (above) goes first.
  useEffect(() => {
    if (!hasDelivery || busyRef.current || !chosenProvider || activeSession || preparedOnPay(chosenProvider)) return
    if (attempted.current.payment === `${chosenProvider}:${cart.total}`) return
    void startPayment(chosenProvider)
  })

  const placeOrder = async () => {
    setPlacing(true)
    await guard(async (assertCurrent) => {
      // A hosted payment page is opened now, for exactly this total.
      const checkoutCart = preparedOnPay(chosenProvider)
        ? await preparePayment(chosenProvider, assertCurrent)
        : await syncCart()
      assertCurrent()
      if (Number(checkoutCart.total) !== Number(cart.total)) {
        throw new Error("Your account pricing has been applied. Please review the updated total before paying.")
      }
      // Validate hosted redirects before reserving the order, then open the payment page.
      const isMakePay = checkoutCart.payment_collection?.payment_sessions?.some(
        (session) => session.provider_id === MAKEPAY_PROVIDER_ID,
      )
      const redirect = isMakePay ? readMakePayRedirect(checkoutCart) : null
      const ambossRedirect =
        chosenProvider === AMBOSS_PROVIDER_ID ? readAmbossRedirect(checkoutCart, countryCode) : null
      const result = await sdk.store.cart.complete(checkoutCart.id)
      assertCurrent()
      if (result.type !== "order") {
        throw new Error(result.error?.message ?? "We couldn't place your order. Please review your details.")
      }
      rememberPayment(chosenProvider)
      const confirmation = `/${countryCode}/order/confirmed?id=${encodeURIComponent(result.order.id)}`
      // The checkout is over, so its place in the browser history goes to the confirmation: Back from
      // the payment page lands on the order, where it can still be paid, and never on a finished checkout.
      const leave = (payment?: string) => {
        onPlaced({ confirmation, payment })
        clearCart()
        if (!payment) return router.replace(confirmation)
        window.history.replaceState(null, "", confirmation)
        window.location.assign(payment)
      }
      // Next time, this browser can fill in the guest's address again. Members have theirs in their account.
      if (!customer) rememberPlacedOrder(result.order.id, checkoutCart.id)
      try {
        // A guest's copy keeps the cart, so the guest can add this order to a new account afterwards.
        const receipt = serializeOrderReceipt(result.order, customer?.id, checkoutCart.id)
        if (receipt) window.sessionStorage.setItem(`vetud_order_${result.order.id}`, receipt)
      } catch {
        // The confirmation page fetches the order when storage is unavailable.
      }
      if (ambossRedirect) {
        try {
          // The confirmation page offers it again if the shopper comes back without paying.
          window.sessionStorage.setItem(AMBOSS_PAY_LINK(result.order.id), ambossRedirect.url)
        } catch {
          // Members still find it in their order history.
        }
        // The order is placed; it's marked paid only when Amboss confirms the payment.
        return leave(ambossRedirect.url)
      }
      if (redirect) {
        try {
          window.sessionStorage.setItem(MAKEPAY_STORAGE.orderId, result.order.id)
          window.sessionStorage.setItem(MAKEPAY_STORAGE.returnState, redirect.returnState)
          window.sessionStorage.setItem(MAKEPAY_STORAGE.countryCode, countryCode)
        } catch {
          // The return page still verifies payment from the state in its URL.
        }
        return leave(redirect.url)
      }
      leave()
    })
    setPlacing(false)
  }

  // The address step starts from an address this shopper used before, so it waits for them (briefly)
  // when there is nothing else to start from.
  const findingAddresses = pastAddresses === null && !address?.address_1 && !customer?.addresses?.length

  const selectedOption = options?.find((option) => option.id === method?.shipping_option_id)
  const place = address?.country_code
    ? [address.city, countryName(address.country_code, locale)].filter(Boolean).join(", ")
    : ""
  const standard = options?.find((option) => optionType(option)?.code === "standard")
  const summaryProps = {
    cart,
    delivery: selectedOption ? deliveryName(selectedOption, t) : undefined,
    standardPrice: standard ? Number(standard.amount) : undefined,
    place: hasAddress ? place : "",
    arrival: selectedOption ? arrivalWindow(optionDays(selectedOption, address?.country_code), locale) : null,
  }

  return (
    <Grid container spacing={{ xs: 3, md: 6 }}>
      <Grid size={{ xs: 12, md: 7 }}>
        {/* On small screens the summary sidebar would sit below the form, so the total stays visible up top. */}
        <Accordion
          disableGutters
          sx={{
            display: { md: "none" },
            mb: 3,
            px: 2,
            bgcolor: "background.paper",
            border: "1px solid",
            borderColor: "divider",
            borderRadius: 3,
            boxShadow: "none",
            "&::before": { display: "none" },
          }}
        >
          <AccordionSummary
            expandIcon={<Icon name="chevronDown" />}
            aria-controls="checkout-summary-content"
            id="checkout-summary-header"
            sx={{ minHeight: 64, "& .MuiAccordionSummary-content": { my: 2 } }}
          >
            <Typography sx={{ fontWeight: 600, flex: 1 }}>{t("summary")}</Typography>
            <Typography sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
              {ct(money(Number(cart.total ?? 0), currency))}
            </Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ px: 0 }}>
            <CheckoutOrderSummary {...summaryProps} compact />
          </AccordionDetails>
        </Accordion>

        <Box sx={{ mb: 3 }}>
          <Typography variant="h5" component="p" sx={{ fontWeight: 600 }}>
            {customer?.first_name ? t("greeting", { name: customer.first_name }) : t("greetingPlain")}
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
            {customer
              ? t("greetingHelp")
              : ct(
                  cart.email && hasAddress
                    ? "Check your delivery, then choose how to pay."
                    : "Add your email and delivery details, then choose how to pay. No account needed.",
                )}
          </Typography>
        </Box>

        {error ? (
          <Alert ref={errorRef} severity="error" onClose={() => setError(null)} sx={{ mb: 3 }}>
            {ct(error)}
          </Alert>
        ) : null}

        <Stack spacing={2}>
          {customer ? null : <ContactSection key={cart.id} cart={cart} busy={busy} onSubmit={saveContact} />}
          {findingAddresses ? (
            <Step index={customer ? 1 : 2} title={t("shipping")} done={false} locked={false}>
              <Skeleton variant="rounded" height={120} />
            </Step>
          ) : (
            <AddressSection
              key={`${cart.id}:${customer?.id ?? "guest"}`}
              cart={cart}
              customer={customer}
              pastAddresses={pastAddresses ?? []}
              countries={countries}
              defaultCountry={
                countries.some((country) => country.code === countryCode) ? countryCode : (countries[0]?.code ?? "")
              }
              busy={busy}
              step={customer ? 1 : 2}
              locked={!customer && !cart.email}
              onSubmit={saveAddress}
              onEditingChange={setAddressEditing}
              onForget={forgetPastAddresses}
            />
          )}
          <DeliverySection
            cart={cart}
            options={hasAddress ? options : null}
            locked={!hasAddress || addressEditing}
            place={place}
            selected={
              options?.some((option) => option.id === pickedDelivery)
                ? pickedDelivery
                : (method?.shipping_option_id ?? "")
            }
            disabled={placing}
            step={customer ? 2 : 3}
            onSelect={chooseDelivery}
          />
          <Step
            index={customer ? 3 : 4}
            title={t("payment")}
            done={false}
            locked={!hasDelivery || addressEditing}
            lockedHint={addressEditing ? ct("Save or cancel your address changes to continue.") : t("paymentLocked")}
          >
            {providers === null ? (
              <Stack spacing={1.25}>
                <Skeleton variant="rounded" height={64} />
                <Skeleton variant="rounded" height={64} />
              </Stack>
            ) : providers.length ? (
              <>
                <RadioGroup
                  name="payment_method"
                  value={chosenProvider}
                  onChange={(event) => choosePayment(event.target.value)}
                  aria-label={t("payment")}
                >
                  <Stack spacing={1.25}>
                    {providers.map((provider) => {
                      const label = PAYMENT_LABELS[provider.id] ?? { title: provider.id, description: "" }
                      const selected = chosenProvider === provider.id
                      return (
                        <Box
                          key={provider.id}
                          component="label"
                          sx={{ ...selectableSx(selected), alignItems: "flex-start" }}
                        >
                          <Radio value={provider.id} disabled={placing} sx={{ mt: -0.25 }} />
                          <Box sx={{ flex: 1, py: 0.75 }}>
                            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                              <Icon name={label.icon ?? "lock"} fontSize="small" sx={{ color: "secondary.main" }} />
                              <Typography sx={{ fontWeight: 600 }}>
                                {ct(label.titleKey ? t(label.titleKey) : translateAction(act, label.title))}
                              </Typography>
                              {provider.id === "pp_system_default" ? (
                                <Box sx={{ ml: "auto !important", pl: 1 }}>
                                  <WiseLogo height={16} />
                                </Box>
                              ) : provider.id === AMBOSS_PROVIDER_ID ? (
                                <Box sx={{ ml: "auto !important", pl: 1 }}>
                                  <CashAppLogo size={22} />
                                </Box>
                              ) : null}
                            </Stack>
                            {selected && label.description ? (
                              <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
                                {translateAction(act, label.description)}
                              </Typography>
                            ) : null}
                            {selected && provider.id === "pp_system_default" ? <WiseCheckoutNote /> : null}
                          </Box>
                        </Box>
                      )
                    })}
                  </Stack>
                </RadioGroup>
                {chosenProvider ? (
                  activeSession || preparedOnPay(chosenProvider) ? (
                    <PayPanel
                      cart={cart}
                      provider={chosenProvider}
                      busy={busy}
                      placing={placing}
                      disabled={busy || deliveryChanging}
                      onPlaceOrder={() => void placeOrder()}
                    />
                  ) : (
                    <Stack direction="row" spacing={1.5} sx={{ mt: 3, alignItems: "center", color: "text.secondary" }}>
                      {busy ? <CircularProgress size={18} color="secondary" /> : null}
                      <Typography variant="body2">{ct(busy ? t("preparingPayment") : t("paymentRetry"))}</Typography>
                      {busy ? null : (
                        <Button size="small" color="secondary" onClick={() => void startPayment(chosenProvider)}>
                          {t("tryAgain")}
                        </Button>
                      )}
                    </Stack>
                  )
                ) : null}
              </>
            ) : (
              <Alert severity="warning">{t("noPayment", { email: SITE.email })}</Alert>
            )}
          </Step>
        </Stack>
      </Grid>

      <Grid size={{ xs: 12, md: 5 }} sx={{ display: { xs: "none", md: "block" } }}>
        <Paper
          variant="outlined"
          sx={{ p: 3, bgcolor: "background.paper", borderRadius: 3, position: "sticky", top: 110 }}
        >
          <CheckoutOrderSummary {...summaryProps} />
        </Paper>
      </Grid>
    </Grid>
  )
}

/** One numbered checkout section. Locked sections show only their title and what unlocks them. */
function Step({
  index,
  title,
  done,
  locked,
  lockedHint,
  action,
  children,
}: {
  index: number
  title: string
  done: boolean
  locked: boolean
  lockedHint?: string
  action?: React.ReactNode
  children?: React.ReactNode
}) {
  const ct = useContentTranslator()
  return (
    <Paper
      component="section"
      variant="outlined"
      aria-label={ct(title)}
      sx={{ p: { xs: 2.5, sm: 3.5 }, borderRadius: 3, bgcolor: locked ? "brand.paper" : brand.white }}
    >
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
        <Box
          aria-hidden
          sx={{
            width: 28,
            height: 28,
            flexShrink: 0,
            borderRadius: "50%",
            display: "grid",
            placeItems: "center",
            fontSize: 13,
            fontWeight: 700,
            bgcolor: done ? "secondary.main" : locked ? "brand.line" : "primary.main",
            color: locked && !done ? "text.secondary" : brand.white,
          }}
        >
          {done ? <Icon name="check" sx={{ fontSize: 16 }} /> : index}
        </Box>
        <Typography
          variant="h6"
          component="h2"
          sx={{ flex: 1, fontWeight: 600, color: locked ? "text.secondary" : "text.primary" }}
        >
          {ct(title)}
        </Typography>
        {ct(action)}
      </Stack>
      {locked ? (
        lockedHint ? (
          <Typography variant="body2" sx={{ color: "text.secondary", mt: 1, pl: 5.5 }}>
            {ct(lockedHint)}
          </Typography>
        ) : null
      ) : children ? (
        <Box sx={{ mt: 2.5, pl: { sm: 5.5 } }}>{children}</Box>
      ) : null}
    </Paper>
  )
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * A guest's first step: the email for the order confirmation, and all they need to order (owner,
 * 2026-11-20). No account or code is needed, even for an email a member account uses: that order is
 * filed in the account. Signing in instead is optional; it takes the form's place, so there is only
 * ever one email field. Once the email is in, the address step offers the code (ReturningShopper).
 */
function ContactSection({
  cart,
  busy,
  onSubmit,
}: {
  cart: HttpTypes.StoreCart
  busy: boolean
  onSubmit: (email: string) => Promise<boolean>
}) {
  const ct = useContentTranslator()
  const act = useTranslations("Actions")
  const [email, setEmail] = useState(cart.email ?? "")
  const [editing, setEditing] = useState(!cart.email)
  const [invalid, setInvalid] = useState(false)
  const [signingIn, setSigningIn] = useState(false)

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const value = email.trim()
    if (!EMAIL_PATTERN.test(value)) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    if (value === cart.email || (await onSubmit(value))) setEditing(false)
  }

  const signInToggle = (
    <Button
      type="button"
      onClick={() => setSigningIn((open) => !open)}
      aria-expanded={signingIn}
      sx={{ minHeight: 44, whiteSpace: "nowrap" }}
    >
      {ct(signingIn ? "Continue as a guest instead" : "Have an account? Sign in")}
    </Button>
  )

  return (
    <Step index={1} title={ct("Contact")} done={Boolean(cart.email) && !editing} locked={false}>
      {editing && signingIn ? (
        <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
          <Box sx={{ width: "100%" }}>
            <AuthPanel context="checkout" initialEmail={EMAIL_PATTERN.test(email.trim()) ? email.trim() : undefined} />
          </Box>
          {signInToggle}
        </Stack>
      ) : editing ? (
        <Box component="form" onSubmit={submit} noValidate>
          <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
            {ct(
              "No account needed. We'll send your order confirmation and updates to this email, and you can create an account after ordering.",
            )}
          </Typography>
          <TextField
            label={act("email")}
            type="email"
            required
            fullWidth
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={invalid}
            helperText={invalid ? ct("Enter a valid email address.") : undefined}
            slotProps={{ htmlInput: { autoComplete: "email", spellCheck: false, inputMode: "email" } }}
          />
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 2, alignItems: { sm: "center" } }}>
            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={busy}
              startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {ct("Continue as a guest")}
            </Button>
            {signInToggle}
          </Stack>
        </Box>
      ) : (
        // The email gets its own line: a long address used to squeeze the buttons beside it.
        <Stack spacing={1.5}>
          <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
            {ct("Ordering as a guest:")}{" "}
            <Box component="strong" sx={{ fontWeight: 650 }}>
              {cart.email}
            </Box>
          </Typography>
          <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap", alignItems: "center" }}>
            <Button
              type="button"
              size="small"
              variant="outlined"
              disabled={busy}
              onClick={() => setEditing(true)}
              sx={{ minHeight: 44, whiteSpace: "nowrap" }}
            >
              {ct("Change")}
            </Button>
          </Stack>
        </Stack>
      )}
    </Step>
  )
}

/**
 * For a guest whose browser hasn't placed an order with this email: the emailed code brings back the
 * addresses they used before. An email alone never does, because anyone can type someone else's. It's
 * offered for every email, so it doesn't give away who is a customer either.
 */
function ReturningShopper({ email }: { email: string }) {
  const ct = useContentTranslator()
  return (
    <Box
      role="group"
      aria-label={ct("Ordered with us before?")}
      sx={{ p: { xs: 2, sm: 2.5 }, mb: 3, border: 1, borderColor: "divider", borderRadius: 2, bgcolor: "brand.paper" }}
    >
      <Typography sx={{ fontWeight: 650 }}>{ct("Ordered with us before?")}</Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5, mb: 2, overflowWrap: "anywhere" }}>
        {ct.rich(
          "Skip the form. Enter the 6-digit code we email to <slot0>{v0}</slot0> and choose an address you used before. The code keeps your address private and signs you in to your account for 30 days.",
          { v0: email },
          { slot0: (chunks) => <strong key="slot0">{chunks}</strong> },
        )}
      </Typography>
      <AuthPanel key={email} context="address" initialEmail={email} />
    </Box>
  )
}

/** The same name and place, whatever phone number or letter case it was saved with. */
function samePlace(a: Parameters<typeof formatAddressLines>[0], b: Parameters<typeof formatAddressLines>[0]) {
  const text = (address: typeof a) => formatAddressLines(address).join("|").toLowerCase()
  return text(a) === text(b)
}

type AddressBody = {
  email: string
  shipping_address: AddressValues
  saveToAccount: boolean
  savedAddressId?: string
  makeDefault?: boolean
  /** Saving to the account is a background fix: its failure doesn't stop checkout. */
  quiet?: boolean
}

function AddressSection({
  cart,
  customer,
  pastAddresses,
  countries,
  defaultCountry,
  busy,
  step,
  locked,
  onSubmit,
  onEditingChange,
  onForget,
}: {
  cart: HttpTypes.StoreCart
  /** Null for a guest: no saved addresses, nothing saved to an account. */
  customer: HttpTypes.StoreCustomer | null
  /** Where this shopper's earlier orders went, the latest first. */
  pastAddresses: AddressValues[]
  countries: { code: string; name: string }[]
  defaultCountry: string
  busy: boolean
  step: number
  locked: boolean
  onSubmit: (body: AddressBody) => Promise<boolean>
  onEditingChange: (editing: boolean) => void
  /** Stops this browser filling in a guest's earlier addresses. */
  onForget: () => void
}) {
  const ct = useContentTranslator()
  const t = useTranslations("Checkout")
  const ta = useTranslations("Address")
  const locale = useLocale()
  const account = useAccount()
  const savedAddresses = customer?.addresses ?? []
  const defaultAddress =
    savedAddresses.find((address) => address.id === customer?.default_shipping_address_id) ??
    savedAddresses.find((address) => address.is_default_shipping)
  const preferred = defaultAddress ?? savedAddresses[0]
  const current = cart.shipping_address?.address_1 ? cart.shipping_address : null
  const email = cart.email || customer?.email || ""
  const withProfile = (address?: Parameters<typeof toAddressValues>[0]): AddressValues => {
    const values = toAddressValues(address)
    const country = inferAddressCountry(
      values,
      countries.map((option) => option.code),
    )
    return {
      ...changeAddressCountry(values, country || values.country_code || defaultCountry),
      first_name: values.first_name || customer?.first_name || "",
      last_name: values.last_name || customer?.last_name || "",
      phone: values.phone || customer?.phone || "",
    }
  }
  const errorsFor = (values: AddressValues) => {
    const errors = validateAddress(
      values,
      (key, args) => ta(key, args),
      ta(getCountryRules(values.country_code).postalLabel as "postal" | "zip" | "postcode"),
    )
    if (!countries.some((country) => country.code === values.country_code))
      errors.country_code = ta("unsupportedCountry")
    return errors
  }
  // Earlier orders' addresses come after the account's own, without repeating any.
  const pastChoices = pastAddresses
    .map((address, index) => ({ ...address, id: `past-${index}` }))
    .filter((address) => !savedAddresses.some((saved) => samePlace(saved, address)))
  const choices = [...savedAddresses, ...pastChoices]
  const findChoice = (values: AddressValues) => choices.find((address) => sameAddress(withProfile(address), values))
  // A guest's one earlier address is filled in at once. With several, or after signing in (anyone could
  // have ordered with that email), the shopper confirms where this order goes.
  const mustChoose = !current && !preferred && pastChoices.length > (customer ? 0 : 1)
  const startMode = (values: AddressValues) =>
    mustChoose ? "choose" : Object.keys(errorsFor(values)).length ? "edit" : "summary"
  const initialSource = current ?? preferred ?? pastChoices[0]
  const [shipping, setShipping] = useState(() => withProfile(initialSource))
  const [selectedId, setSelectedId] = useState(
    () => (initialSource && findChoice(shipping)?.id) ?? (current ? "current" : "new"),
  )
  const [mode, setMode] = useState<"summary" | "choose" | "edit" | "new">(() =>
    initialSource ? startMode(shipping) : "new",
  )
  const [showErrors, setShowErrors] = useState(Boolean(initialSource))
  const [saveToAccount, setSaveToAccount] = useState(Boolean(customer))
  const [makeDefault, setMakeDefault] = useState(false)
  const [defaultError, setDefaultError] = useState(false)
  const autoApplied = useRef(false)
  const shippingErrors = errorsFor(shipping)
  const valid = Object.keys(shippingErrors).length === 0
  const selectedSaved = savedAddresses.find((address) => address.id === selectedId)
  const editingDefault = Boolean(selectedSaved && selectedSaved.id === defaultAddress?.id)
  const matchingSaved = savedAddresses.find((address) => sameAddress(withProfile(address), shipping))
  const matchingChoice = matchingSaved ?? findChoice(shipping)
  const isDefault = Boolean(matchingSaved && matchingSaved.id === defaultAddress?.id)
  const isApplied = Boolean(current && cart.email && valid && sameAddress(shipping, current))
  const disabled = busy || account.pending
  const isEditor = mode === "edit" || mode === "new"

  useEffect(() => {
    onEditingChange(mode !== "summary")
  }, [mode, onEditingChange])

  const bodyFor = (persist = false): AddressBody => ({
    email,
    shipping_address: normalizeAddress(shipping),
    saveToAccount: persist,
    ...(selectedSaved
      ? { savedAddressId: selectedSaved.id }
      : matchingSaved
        ? { savedAddressId: matchingSaved.id }
        : {}),
    ...(persist && (makeDefault || !defaultAddress) ? { makeDefault: true } : {}),
  })

  // Returning shoppers can continue immediately with the cart address or their default.
  useEffect(() => {
    if (autoApplied.current || mode !== "summary" || !initialSource) return
    autoApplied.current = true
    if (valid && !isApplied) void onSubmit({ ...bodyFor(), quiet: true })
  })

  const restore = () => {
    const source = current ?? preferred ?? pastChoices[0]
    const values = withProfile(source)
    setShipping(values)
    setSelectedId(findChoice(values)?.id ?? (current ? "current" : "new"))
    setShowErrors(false)
    setMode(source ? startMode(values) : "new")
    setDefaultError(false)
  }
  const choose = () => {
    autoApplied.current = true
    setSelectedId(matchingChoice?.id ?? (current ? "current" : "new"))
    setDefaultError(false)
    setMode("choose")
  }
  const pick = (id: string) => {
    setSelectedId(id)
    setShipping(withProfile(id === "current" ? current : choices.find((address) => address.id === id)))
    setDefaultError(false)
  }
  const edit = () => {
    autoApplied.current = true
    setSelectedId(matchingSaved?.id ?? selectedId)
    setSaveToAccount(Boolean(customer))
    setMakeDefault(false)
    setShowErrors(false)
    setMode("edit")
  }
  const add = () => {
    autoApplied.current = true
    setShipping(withProfile({ country_code: shipping.country_code }))
    setSelectedId("new")
    setSaveToAccount(Boolean(customer))
    setMakeDefault(false)
    setShowErrors(false)
    setMode("new")
  }
  const applyAddress = async () => {
    if (!valid) {
      setShowErrors(true)
      setMode("edit")
      return
    }
    // An earlier order's address joins the account once it's used, ready for the next order.
    const keep = Boolean(customer && !matchingSaved && pastChoices.some((address) => address.id === selectedId))
    if (await onSubmit(keep ? { ...bodyFor(true), quiet: true } : bodyFor())) setMode("summary")
  }
  const setDefault = async () => {
    if (!matchingSaved || disabled) return
    setDefaultError(false)
    try {
      await account.updateAddress(matchingSaved.id, { is_default_shipping: true })
    } catch {
      setDefaultError(true)
    }
  }
  const lines = (values: Parameters<typeof formatAddressLines>[0]) =>
    [...formatAddressLines(values).slice(0, -1), countryName(values.country_code, locale)].filter(Boolean)
  const addressPreview = (
    <Box
      sx={{
        p: { xs: 2, sm: 2.5 },
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "brand.paper",
        overflowWrap: "anywhere",
      }}
    >
      <Stack direction="row" useFlexGap spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", mb: 1 }}>
        <Typography variant="body2" sx={{ fontWeight: 650 }}>
          {ct("Deliver to")}
        </Typography>
        {isDefault ? <Chip size="small" label={t("defaultAddress")} color="secondary" /> : null}
      </Stack>
      {lines(shipping).map((line, index) => (
        <Typography
          key={index}
          variant="body2"
          sx={{ fontWeight: index === 0 ? 650 : 400, color: index === 0 ? "text.primary" : "text.secondary" }}
        >
          {line}
        </Typography>
      ))}
    </Box>
  )

  return (
    <Step
      index={step}
      title={t("shipping")}
      done={mode === "summary" && isApplied}
      locked={locked}
      lockedHint={ct("Add your email above first.")}
    >
      {defaultError ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          {ct("Couldn't change the default address. Please try again.")}
        </Alert>
      ) : null}
      {mode === "summary" ? (
        <Stack spacing={1.5}>
          {addressPreview}
          <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
            <Button
              type="button"
              variant="outlined"
              size="small"
              disabled={disabled}
              onClick={edit}
              sx={{ minHeight: 44 }}
            >
              {ct("Edit address")}
            </Button>
            {choices.length > (matchingChoice ? 1 : 0) ? (
              <Button type="button" size="small" disabled={disabled} onClick={choose} sx={{ minHeight: 44 }}>
                {ct("Choose saved address")}
              </Button>
            ) : null}
            <Button
              type="button"
              size="small"
              disabled={disabled}
              onClick={add}
              startIcon={<Icon name="plus" />}
              sx={{ minHeight: 44 }}
            >
              {t("addAddress")}
            </Button>
            {matchingSaved && !isDefault ? (
              <Button
                type="button"
                size="small"
                disabled={disabled}
                onClick={() => void setDefault()}
                sx={{ minHeight: 44 }}
              >
                {ct("Make default")}
              </Button>
            ) : null}
          </Stack>
          {isDefault ? (
            <Typography variant="caption" color="text.secondary" role="status">
              {ct("Your default address is used automatically for future orders.")}
            </Typography>
          ) : null}
          {!customer && matchingChoice ? (
            <Stack
              direction="row"
              useFlexGap
              sx={{ alignItems: "center", flexWrap: "wrap", columnGap: 1, color: "text.secondary" }}
            >
              <Typography variant="caption">{ct("Filled in from your earlier order on this device.")}</Typography>
              <Button
                type="button"
                size="small"
                color="inherit"
                onClick={onForget}
                sx={{ minHeight: 44, px: 0.5, fontSize: 12, textDecoration: "underline" }}
              >
                {ct("Don't remember it here")}
              </Button>
            </Stack>
          ) : null}
          <Typography variant="caption" sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>
            {t("confirmationTo", { email })}
          </Typography>
          {!isApplied ? (
            <Button
              type="button"
              variant="contained"
              size="large"
              disabled={disabled}
              onClick={() => void applyAddress()}
              startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
              sx={{ alignSelf: { sm: "flex-start" } }}
            >
              {t("useAddress")}
            </Button>
          ) : null}
        </Stack>
      ) : null}

      {mode === "choose" ? (
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            {ct(
              defaultAddress
                ? "Choose where to deliver this order. Your default stays the same unless you change it."
                : "Choose where to deliver this order.",
            )}
          </Typography>
          <RadioGroup
            name="saved_address"
            value={selectedId}
            onChange={(event) => pick(event.target.value)}
            aria-label={t("savedAddress")}
          >
            <Stack spacing={1.25}>
              {savedAddresses.map((address) => (
                <Box
                  key={address.id}
                  component="label"
                  sx={{
                    ...selectableSx(selectedId === address.id),
                    alignItems: "start",
                    cursor: disabled ? "default" : "pointer",
                    overflowWrap: "anywhere",
                  }}
                >
                  <Radio value={address.id} disabled={disabled} sx={{ minHeight: 44, minWidth: 44 }} />
                  <Box sx={{ py: 0.75, minWidth: 0 }}>
                    <Stack
                      direction="row"
                      useFlexGap
                      spacing={1}
                      sx={{ alignItems: "center", flexWrap: "wrap", mb: 0.5 }}
                    >
                      <Typography variant="body2" sx={{ fontWeight: 650 }}>
                        {address.address_name || [address.first_name, address.last_name].filter(Boolean).join(" ")}
                      </Typography>
                      {address.id === defaultAddress?.id ? (
                        <Chip size="small" label={t("defaultAddress")} color="secondary" />
                      ) : null}
                    </Stack>
                    {lines(address).map((line, index) => (
                      <Typography key={index} variant="body2" color="text.secondary">
                        {line}
                      </Typography>
                    ))}
                  </Box>
                </Box>
              ))}
              {pastChoices.map((address) => (
                <Box
                  key={address.id}
                  component="label"
                  sx={{
                    ...selectableSx(selectedId === address.id),
                    alignItems: "start",
                    cursor: disabled ? "default" : "pointer",
                  }}
                >
                  <Radio value={address.id} disabled={disabled} sx={{ minHeight: 44, minWidth: 44 }} />
                  <Box sx={{ py: 0.75, minWidth: 0 }}>
                    <Stack
                      direction="row"
                      useFlexGap
                      spacing={1}
                      sx={{ alignItems: "center", flexWrap: "wrap", mb: 0.5 }}
                    >
                      <Typography variant="body2" sx={{ fontWeight: 650 }}>
                        {[address.first_name, address.last_name].filter(Boolean).join(" ")}
                      </Typography>
                      {address.id === "past-0" ? (
                        <Chip size="small" variant="outlined" label={ct("Your last order")} color="secondary" />
                      ) : null}
                    </Stack>
                    {lines({ ...address, first_name: "", last_name: "" }).map((line, index) => (
                      <Typography key={index} variant="body2" color="text.secondary">
                        {line}
                      </Typography>
                    ))}
                  </Box>
                </Box>
              ))}
              {current && !choices.some((address) => sameAddress(withProfile(address), current)) ? (
                <Box component="label" sx={selectableSx(selectedId === "current")}>
                  <Radio value="current" disabled={disabled} />
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 650 }}>
                      {ct("Current order address")}
                    </Typography>
                    {lines(current).map((line, index) => (
                      <Typography key={index} variant="body2" color="text.secondary">
                        {line}
                      </Typography>
                    ))}
                  </Box>
                </Box>
              ) : null}
            </Stack>
          </RadioGroup>
          <Button
            type="button"
            variant="outlined"
            size="large"
            fullWidth
            disabled={disabled}
            onClick={add}
            startIcon={<Icon name="plus" />}
            sx={{ minHeight: 56 }}
          >
            {t("addAddress")}
          </Button>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: mustChoose
                  ? "minmax(0, 1fr) minmax(0, 1fr)"
                  : "minmax(0, 1.2fr) minmax(0, 1.4fr) minmax(0, 0.7fr)",
              },
              gap: 1,
            }}
          >
            <Button
              type="button"
              variant="contained"
              disabled={disabled}
              onClick={() => void applyAddress()}
              sx={{ minHeight: 48, minWidth: 0, px: 1.5 }}
            >
              {t("useAddress")}
            </Button>
            <Button
              type="button"
              variant="outlined"
              disabled={disabled}
              onClick={edit}
              sx={{ minHeight: 48, minWidth: 0, px: 1.5 }}
            >
              {ct("Edit selected address")}
            </Button>
            {/* Nothing to go back to until an address has been chosen. */}
            {mustChoose ? null : (
              <Button type="button" disabled={disabled} onClick={restore} sx={{ minHeight: 48, minWidth: 0, px: 1.5 }}>
                {t("cancel")}
              </Button>
            )}
          </Box>
        </Stack>
      ) : null}

      {mode === "new" && !current && !choices.length ? (
        customer ? (
          <Typography variant="body2" role="status" sx={{ color: "text.secondary", mb: 2 }}>
            {ct("We don't have a delivery address for you yet. Add it below and we'll keep it for next time.")}
          </Typography>
        ) : (
          <ReturningShopper email={email} />
        )
      ) : null}

      {isEditor ? (
        <Box
          component="form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            if (disabled) return
            setShowErrors(true)
            if (!valid) {
              event.currentTarget
                .querySelector<HTMLElement>(`[id="shipping-${Object.keys(shippingErrors)[0]}"]`)
                ?.focus()
              return
            }
            void onSubmit(bodyFor(saveToAccount)).then((ok) => {
              if (ok) setMode("summary")
            })
          }}
        >
          <Box component="fieldset" disabled={disabled} inert={disabled} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
            <Typography component="legend" sx={{ p: 0, mb: 1, fontWeight: 650 }}>
              {ct(mode === "new" ? "Add a shipping address" : "Edit shipping address")}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
              {ct(
                "Enter your delivery details below. You can type the full address yourself or choose a street suggestion.",
              )}
            </Typography>
            <AddressFields
              prefix="shipping"
              values={shipping}
              errors={showErrors ? shippingErrors : {}}
              countries={countries}
              onChange={setShipping}
              showAutofillHint={false}
              disabled={disabled}
            />
            {customer ? (
              <Stack sx={{ mt: 1.5 }}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={saveToAccount}
                      onChange={(event) => {
                        setSaveToAccount(event.target.checked)
                        if (!event.target.checked) setMakeDefault(false)
                      }}
                    />
                  }
                  label={selectedSaved ? ct("Update this saved address") : t("save")}
                />
                {saveToAccount ? (
                  !defaultAddress || editingDefault ? (
                    <Typography variant="caption" color="text.secondary" sx={{ pl: 4 }}>
                      {ct("This will be your default address for future orders.")}
                    </Typography>
                  ) : (
                    <FormControlLabel
                      control={
                        <Checkbox checked={makeDefault} onChange={(event) => setMakeDefault(event.target.checked)} />
                      }
                      label={ct("Use as my default address for future orders")}
                    />
                  )
                ) : null}
              </Stack>
            ) : null}
          </Box>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 2 }}>
            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={disabled}
              startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {t("continue")}
            </Button>
            {initialSource ? (
              <Button type="button" disabled={disabled} onClick={restore}>
                {t("cancel")}
              </Button>
            ) : null}
          </Stack>
        </Box>
      ) : null}
    </Step>
  )
}

function DeliverySection({
  cart,
  options,
  locked,
  place,
  selected,
  disabled,
  step,
  onSelect,
}: {
  cart: HttpTypes.StoreCart
  options: HttpTypes.StoreCartShippingOption[] | null
  locked: boolean
  place: string
  /** The chosen option's id, shown from the click on, before the cart has saved it. */
  selected: string
  disabled: boolean
  step: number
  onSelect: (optionId: string) => void
}) {
  const ct = useContentTranslator()
  const t = useTranslations("Checkout")
  const locale = useLocale()
  const money = useMoney()
  const country = cart.shipping_address?.country_code

  return (
    <Step index={step} title={t("delivery")} done={Boolean(selected)} locked={locked} lockedHint={t("deliveryLocked")}>
      {place ? (
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", color: "text.secondary", mb: 2 }}>
          <Icon name="truck" fontSize="small" sx={{ color: "secondary.main" }} />
          <Typography variant="body2">{t("deliveringTo", { place })}</Typography>
        </Stack>
      ) : null}
      {options?.length ? <CarrierLogos country={country} /> : null}
      {options === null ? (
        <Stack spacing={1.25}>
          <Skeleton variant="rounded" height={68} />
          <Skeleton variant="rounded" height={68} />
        </Stack>
      ) : options.length ? (
        <RadioGroup
          name="delivery_method"
          value={selected}
          onChange={(event) => onSelect(event.target.value)}
          aria-label={t("delivery")}
        >
          <Stack spacing={1.25}>
            {options.map((option) => {
              const amount = Number(option.amount)
              const description = optionType(option)?.description
              const days = optionDays(option, country)
              const arrival = arrivalWindow(days, locale)
              return (
                <Box
                  key={option.id}
                  component="label"
                  sx={{ ...selectableSx(selected === option.id), gridTemplateColumns: "auto minmax(0, 1fr) auto" }}
                >
                  <Radio value={option.id} disabled={disabled} />
                  <Box sx={{ flex: 1, minWidth: 0, py: 0.5 }}>
                    <Stack direction="row" sx={{ alignItems: "center", flexWrap: "wrap", columnGap: 1, rowGap: 0.25 }}>
                      <Typography sx={{ fontWeight: 600 }}>{ct(deliveryName(option, t))}</Typography>
                      {/* Every parcel is tracked, whichever service carries it (shipping policy). */}
                      <Chip label={t("tracked")} size="small" sx={{ height: 20, fontSize: 11, fontWeight: 600 }} />
                    </Stack>
                    {days ? <Typography variant="body2">{t("businessDays", days)}</Typography> : null}
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                      {ct(arrival ? t("arrives", { date: arrival }) : description)}
                    </Typography>
                  </Box>
                  <Typography sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                    {ct(amount === 0 ? t("free") : money(amount, cart.currency_code))}
                  </Typography>
                </Box>
              )
            })}
          </Stack>
        </RadioGroup>
      ) : (
        <Alert severity="warning">{t("noDelivery", { email: SITE.email })}</Alert>
      )}
    </Step>
  )
}

function PayPanel({
  cart,
  provider,
  busy,
  placing,
  disabled,
  onPlaceOrder,
}: {
  cart: HttpTypes.StoreCart
  provider: string
  /** Something is being saved, so the total may still change. */
  busy: boolean
  placing: boolean
  disabled: boolean
  onPlaceOrder: () => void
}) {
  const ct = useContentTranslator()
  const act = useTranslations("Actions")
  const money = useMoney()
  const total = money(Number(cart.total ?? 0), cart.currency_code)

  return (
    <Box sx={{ mt: 3, pt: 3, borderTop: "1px solid", borderColor: "divider" }}>
      <Button
        variant="contained"
        size="large"
        onClick={onPlaceOrder}
        disabled={disabled}
        startIcon={busy ? <CircularProgress size={16} color="inherit" /> : <LockOutlinedIcon />}
        sx={{ minWidth: { xs: 0, sm: 260 }, width: { xs: "100%", sm: "auto" } }}
      >
        {ct(
          placing
            ? act("placingOrder")
            : busy
              ? "Updating your total…"
              : act("orderAmount", { action: act("placeOrder"), amount: total }),
        )}
      </Button>
      <Typography variant="body2" sx={{ color: "text.secondary", mt: 2, fontSize: 13 }}>
        {ct(
          provider === AMBOSS_PROVIDER_ID
            ? "By placing your order you agree to our terms of sale and confirm the products are for laboratory research use only. You will be taken to a secure page to pay with Cash App. If you don't finish, you can return to the payment from your order confirmation. We ship once your payment is confirmed."
            : provider === MAKEPAY_PROVIDER_ID
              ? "By placing your order you agree to our terms of sale and confirm the products are for laboratory research use only. You will be taken to MakePay to complete your payment; we ship as soon as it is confirmed."
              : "By placing your order you agree to our terms of sale and confirm the products are for laboratory research use only. Next you'll see your Wise payment details; we ship as soon as payment is received.",
        )}
      </Typography>
    </Box>
  )
}
