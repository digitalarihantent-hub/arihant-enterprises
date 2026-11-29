---
name: "Arihant Enterprises Homepage"
description: "A navy-and-orange B2B textile storefront built around illustrative fabric collections and direct inquiry."
colors:
  navy: "#1e2342"
  orange: "#e85324"
  action-orange: "#c9411b"
  orange-hover: "#a63414"
  gold: "#f6c764"
  cream: "#f6f1e9"
  cream-deep: "#f2e5d7"
  cream-deep: "#f2e5d7"
  paper: "#fffdf9"
  muted: "#5f6473"
  muted-on-dark: "#c9cbd6"
  copy-on-dark: "#e1e3ec"
  tile-copy: "#f0edf0"
  line: "#e4ddd2"
  footer-navy: "#171b32"
  footer-copy: "#d1d2da"
  tag-bg: "#f3e5d7"
  tag-ink: "#974021"
  illustration-backdrop: "#e9c9c0"
  white: "#ffffff"
  warm-rule: "#d8d0c4"
  collection-backdrop: "#ded8ce"
  collection-note: "#6b6870"
  inquiry-warm: "#f5f1eb"
typography:
  display:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(3rem, 5.2vw, 5.15rem)"
    fontWeight: 800
    lineHeight: 0.99
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(2rem, 3.5vw, 3.35rem)"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.04em"
  body:
    fontFamily: "Barlow, Arial, sans-serif"
    fontSize: "1rem"
  label:
    fontFamily: "Barlow, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 800
  compact:
    fontFamily: "Barlow, Arial, sans-serif"
    fontSize: "0.75rem"
  lead:
    fontFamily: "Barlow, Arial, sans-serif"
    fontSize: "1.125rem"
  title:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
  collection:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(1.15rem, 1.7vw, 1.55rem)"
    fontWeight: 800
  social-title:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(1.5rem, 2.7vw, 2.3rem)"
    fontWeight: 800
  mobile-display:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "2.3rem"
    fontWeight: 800
  mobile-display-fluid:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(2.8rem, 12vw, 4.2rem)"
rounded:
  none: "0"
  control: "3px"
spacing:
  section: "clamp(54px, 7vw, 96px)"
  inset: "5%"
components:
  button-primary:
    backgroundColor: "{colors.action-orange}"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
    padding: "12px 19px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.orange-hover}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
    padding: "12px 19px"
    height: "48px"
  collection-card:
    backgroundColor: "{colors.cream}"
    textColor: "#ffffff"
    rounded: "{rounded.none}"
---

# Design System: Arihant Enterprises Homepage

## Overview

**Creative North Star: "The Textile Inquiry Desk"**

The homepage is an image-led B2B storefront with the visual authority of a textile showroom and the directness of a business contact sheet. The established world uses deep navy fields, orange inquiry actions and gold emphasis, with extensive warm neutrals that keep dense service and contact information readable. It favors sharp, utilitarian controls and large condensed typography rather than decorative cards or retail e-commerce conventions.

The primary visitor journey is browse-to-inquire: the first viewport establishes the made-to-order offer, then collections and process categories provide visible routes into WhatsApp, call, navigation and the inquiry form. The textile images are original illustrations and must remain explicitly identified as illustrative, never as product photographs or depictions of stock.

**Key Characteristics:**
- Navy establishes the main navigation, hero and high-contrast factual fields.
- Orange is reserved for actions and selected emphasis; gold highlights copy and hierarchy within navy areas.
- Barlow Condensed gives display and section headings their compressed industrial character.
- Square or nearly square geometry keeps cards and controls direct and catalog-like.
- All commercial actions lead to a conversation, not checkout or pricing.

## Colors

The palette is a three-part relationship: authoritative navy, an accessible deep-orange action color and warm gold against cream and paper neutrals. The brighter orange is reserved for focus and accent details.

### Primary
- **Arihant Navy** (`#1e2342`): Header topline, hero, inquiry panel, address strip and footer. It is also the default heading and text-ink color.
- **Inquiry Orange** (`#e85324`): Focus outlines and accent details.
- **Deep Inquiry Orange** (`#c9411b`): Filled contact actions and the GSTIN badge; white text maintains readable contrast.
- **Action Hover** (`#a63414`): Darker contact-action hover state.
- **Harvest Gold** (`#f6c764`): Hero headline emphasis, gold labels and facts displayed on navy.

### Neutral
- **Cream** (`#f6f1e9`): Collection-section background and warm surface separation.
- **Paper** (`#fffdf9`): Main content surface for cards and expanded catalog items.
- **Muted Slate** (`#5f6473`): Supporting paragraph text and collection-section copy.
- **Warm Line** (`#e4ddd2`): Borders and subtle dividers.
- **Footer Navy** (`#171b32`): Footer and address-strip field used for the darkest page bands.

### Named Rules
**The Illustration Rule.** Textile artwork may illustrate categories and visual interest, but every hero or collection image must remain visually and verbally distinguishable from an actual product photograph or stock depiction.

**The Inquiry Rule.** Orange actions indicate direct contact or inquiry. Do not add prices, purchase-cart affordances or unverified product-performance claims.

## Typography

**Display Font:** Barlow Condensed 800 (`"Barlow Condensed", "Arial Narrow", sans-serif`)
**Body Font:** Barlow 400–800 (`"Barlow", Arial, sans-serif`)

The pairing is direct and industrial: the condensed face carries large headlines and repeated service headings, while Barlow carries navigation, paragraph copy, labels and controls. Uppercase is limited to practical labels and badges; sentence case is used for section and collection headings.

### Hierarchy
- **Display** (Barlow Condensed 800, `clamp(3rem, 5.2vw, 5.15rem)` desktop and `2.3rem` at 390px and below, `0.99` line-height): Main homepage headline, with gold used for the second line.
- **Headline** (Barlow Condensed 800, `clamp(2rem, 3.5vw, 3.35rem)`, `1.05` line-height): Collection and major section headings.
- **Title** (Barlow Condensed 700–800, approximately `1rem–1.25rem`): Service, FAQ and card titles.
- **Body** (Barlow 400–600, `1rem` standard and `1.125rem` hero lead, `1.5–1.7` line-height): Supporting copy and informational fact panels.
- **Compact / Label / Action** (Barlow 700–800, `0.75rem` compact and `0.875rem` standard): Navigation, buttons, summaries and compact controls.

## Layout

The homepage uses edge-to-edge full-width bands, with content set inside centered inner widths rather than one continuous card. The store header uses 5% horizontal inset (`4%` on mobile), and the hero is a 100%-wide navy band with a `1500px` maximum and a `630px` minimum height. Its grid is approximately `0.82fr` copy to `1.18fr` image. Collection and service content are capped at `1320px`.

The collection grid is four columns at desktop, two columns at `980px` and below, and remains two columns through `700px`; at `390px` and below only the card title is retained, with short descriptions hidden. Facts and services use four columns at wide sizes and two columns at `700px` and below. The inquiry area uses two columns on wide screens and stacks on narrow screens. Social links change from a row to a two-column grid on mobile.

Observed breakpoints:
- `980px`: Two-column collection grid; hero becomes `300px/.9fr + 1.1fr` at its tablet size; header navigation moves to a second row.
- `700px`: Hero stacks with the illustration first and copy second; collection cards stay in two columns; facts and services become two columns; section content uses `4%` inset.
- `390px`: Collection card descriptions are hidden and titles shrink.

Section spacing uses `clamp(54px, 7vw, 96px)` vertically; horizontal section inset is `5%`, or `4%` for the mobile storefront override.

## Elevation & Depth

The system is flat. Navy, cream and paper bands create depth by tonal contrast rather than shadow. The collection card uses a bottom-up navy gradient to maintain white copy contrast over artwork; no decorative elevation is used.

The only repeated motion is a subtle lift on primary buttons and a controlled scale on collection imagery. The `storefront.css` transition durations are `180ms` for buttons and `450ms` for collection images, both with easing rather than spring motion.

## Shapes

This homepage uses sharp or minimally rounded rectangles. Storefront cards, inquiry panels, form controls, buttons and contact tiles use `0` or `3px` radius. Collection cards are rectangular and approximately `0.82` aspect ratio on desktop, becoming `0.76` at mobile widths. The two-column collection grid has `14px` desktop gaps and `9px` mobile gaps. Rounded shapes are not a general part of the storefront language; the base page's legacy floating WhatsApp pill and GSTIN badges may remain as isolated utility forms.

## Components

### Header and Navigation
- The topline is navy and holds the location plus a direct call action.
- The sticky white header has the company logo, center navigation and call/WhatsApp actions.
- Navigation links are Barlow 700, condensed only in the surrounding hero and section titles.
- At `980px`, navigation wraps below the brand and actions and scrolls horizontally.
- The header phone action is hidden on mobile; a direct-call action remains visible in the hero.

### Hero Banner
- The banner spans the full width and divides an oversized navy copy column from a minimum `630px` textile illustration panel.
- The display headline uses Barlow Condensed 800 and gold on the final line.
- Lead copy uses Barlow `1.04rem`, `1.7` line-height and a `470px` maximum width.
- The hero offers WhatsApp, call and anchor actions. Mobile actions stack to full width.
- The illustration uses a large figcaption: “Original illustration · not a product photograph.”

### Buttons
- **Primary:** Orange `#e85324`, white text, `3px` radius, `48px` minimum height and `12px 19px` padding.
- **Hover:** Orange deepens to `#c9411b` and moves upward `2px`.
- **Hero Secondary / Light:** Transparent with a translucent white border, reversing to white fill and navy text on hover.
- **Square Utility:** Service, contact and inquiry controls use `0` radius in their storefront overrides where a more direct catalog style is required.

### Collection Cards
- Cards fill a four-column desktop grid and aspect-ratio `0.82`; on mobile they use `0.76`.
- An image fills the card; a bottom gradient rises from transparent to `rgba(19,23,43,.86)` for title contrast.
- Titles use Barlow Condensed 800 and small supporting copy uses Barlow 700 or 400.
- Hover scales artwork `1.045` over `450ms`.
- The collection note explicitly says artwork is illustrative and is not stock or photography.

### Facts and Service Panels
- Four navy fact blocks use thin separators and become a two-column field at `700px`, with edge rules removed on mobile.
- Service panels use a four-column rule with no individual card fill or radius; mobile becomes two columns.
- Additional catalog items live in a native `<details>`/`<summary>` disclosure, with square cards and a pale tag treatment.

### Inquiry and Contact
- The inquiry section uses navy contact information beside a square-cornered form card.
- Required fields use Barlow, `16px` form font size, full-width control sizing and explicit labels.
- The primary submit action opens a prefilled WhatsApp message.
- Direct contact cards expose call, WhatsApp, email, map, social and company-profile destinations.
- Inquiry details and submitted facts must describe the customer's requirement; no prices or inventory statuses are presented.

### Accessibility and Interaction
- A skip link appears at `:focus`; it moves from hidden to `top: 8px` rather than changing layout.
- Keyboard-visible focus uses a `3px` orange outline with `3px` offset for header, hero, collection, social and summary controls.
- Contact and service controls use the same orange focus outline with `3px` offset.
- Form controls use a `3px` orange outline and `2px` offset in `:focus-visible`; storefront inquiry focus removes the extra legacy box shadow.
- Required form fields retain native HTML validation, labels and semantic form structure.
- Under `@media (prefers-reduced-motion: reduce)`, HTML smooth scrolling is disabled and button/card transitions are removed.
- Reduced-motion state also disables button lift and collection-card image scaling on hover.

## Do's and Don'ts

- **Do** use navy for broad institutional bands and collection copy contrast.
- **Do** use orange for actions that initiate contact or inquiry.
- **Do** use gold selectively for emphasis inside navy fields.
- **Do** keep textile illustrations labeled as original illustrations and avoid presenting them as real stock or factory photography.
- **Do** preserve explicit call, WhatsApp, email and map destinations.
- **Do** keep cards, inquiry surfaces and form controls square or nearly square.
- **Do** preserve the `980px`, `700px` and `390px` responsive behavior.
- **Do** preserve keyboard focus and reduced-motion behavior.
- **Do not** introduce retail prices, cart states or inventory claims.
- **Do not** add unverified GSM, capacity, customer, product-performance or delivery claims.
- **Do not** replace the condensed-display/body pairing with a default retail or serif treatment.
- **Do not** use multiple saturated accent colors across a page.
- **Do not** add large ambient shadows or floating card geometry to the storefront.
