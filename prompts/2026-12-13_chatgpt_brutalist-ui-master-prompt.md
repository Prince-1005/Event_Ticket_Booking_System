# External AI Session — ChatGPT (UI Master Prompt)

- **Tool**: ChatGPT (website)
- **Date**: 2026-12-13
- **Topic**: Brutalist Event Ticket Booking System UI Master Prompt

---

{Prompt:
Based on this project.
create prompt for Event Ticket Booking System.
Use Cutting edge UI tools for animation, rendering, building very interactive website according to subject of project.
Use Brutalism UI.
Choose a particular UI Element for Showing Events. Same things apply to every component.
Choose appropriate UI Element for Buttons too.
}
{
responce:
Yes. I reviewed the **Incubyte Event Ticket Booking System assessment** you uploaded and I would design the prompt around its actual requirements rather than making a generic ticket-booking UI. The assessment explicitly requires a React SPA using HTML5/CSS3/Tailwind, event discovery/search/filtering, booking by ticket quantity, My Bookings/cancellation, and admin event management; the backend has specific event and booking rules that the UI should communicate clearly. 

For the visual direction, I’d use **Brutalism + editorial/event-poster aesthetics + layered motion**, while keeping the actual booking UX extremely clear.

Here is the **master prompt** I would give to Codex/Claude Code.

You are a senior product designer, creative developer, motion designer, and frontend architect.

Build a production-quality **Event Ticket Booking System** as a React SPA.

This is an Incubyte TDD assessment, so the UI must satisfy the functional requirements of the assessment while demonstrating exceptional frontend engineering, visual design, interaction design, animation, responsiveness, accessibility, and maintainability.

The backend/API will provide authentication, events, searching/filtering, booking, cancellation, seat inventory, and admin event management.

Do NOT create a generic "modern SaaS dashboard".

Create a distinctive **Brutalist Event Platform** that feels like a combination of:

- Contemporary digital brutalism
- International/poster design
- Modern concert ticketing
- Editorial typography
- Physical event tickets
- Digital wayfinding
- Experimental motion design
- Controlled chaos
- High-contrast information design

The website should feel memorable within the first 3 seconds.

==================================================
1. CORE DESIGN PHILOSOPHY
==================================================

Use **Functional Brutalism**, not decorative brutalism.

The UI must look unconventional while remaining extremely easy to use.

Principles:

- Strong typography
- Hard edges
- Thick borders
- High contrast
- Large type
- Intentional asymmetry
- Offset elements
- Visible hierarchy
- Sharp containers
- Poster-like compositions
- Limited but powerful color palette
- Strong grid system
- Minimal unnecessary decoration
- Deliberate visual tension
- Motion with purpose

Avoid:

- Generic SaaS gradients
- Excessive glassmorphism
- Generic rounded cards
- Generic Bootstrap appearance
- Excessive shadows
- Random animations
- Excessive 3D
- Excessive neon
- Visual clutter that harms usability

The brutalism must be systematic.

==================================================
2. VISUAL IDENTITY
==================================================

Create a unique visual language for the entire application.

Use a strict design system.

Base palette:

- Primary background: near-black / off-white depending on theme
- Primary text: maximum contrast
- Accent 1: electric red/orange
- Accent 2: acid green or electric blue
- Warning: strong yellow
- Error: red
- Success: green

Do not use every accent simultaneously.

Each page should have:

- One dominant background
- One dominant accent
- One supporting accent

Typography:

Use a distinctive combination of:

- Large condensed display font for event titles
- Monospace font for metadata
- Clean sans-serif for body/UI

Examples of visual hierarchy:

EVENT 07

SAT
18
DEC

AHMEDABAD

₹799

BOOK →

Metadata should look almost like technical labels.

==================================================
3. ONE UNIFIED UI LANGUAGE
==================================================

IMPORTANT:

Choose a particular UI element for each category of content and use it consistently throughout the entire application.

Do NOT create every section using a different visual style.

The following visual primitives become the design language.

------------------------------
EVENTS
------------------------------

Use a **Brutalist Event Poster Tile** as the ONLY primary event representation.

Do NOT use ordinary rounded event cards.

Every event throughout the application must use the same Event Poster Tile.

Structure:

┌──────────────────────────────┐
│  EVENT 042                   │
│                              │
│      EVENT IMAGE             │
│                              │
│      EVENT TITLE             │
│                              │
│  SAT 18 DEC                  │
│  07:30 PM                    │
│  AHMEDABAD                   │
│                              │
│  FROM ₹799       BOOK →      │
└──────────────────────────────┘

Characteristics:

- Sharp rectangular container
- 2–4px solid border
- Hard offset shadow
- Asymmetric image crop
- Event code displayed prominently
- Category label
- Date/time metadata
- Venue
- Starting price
- Availability indicator
- Brutalist action area
- Hover transformation

The same Event Poster Tile must appear in:

- Homepage
- Search results
- Category pages
- Recommendations
- Admin event listing
- Related events
- Booking confirmation recommendations

Only the content changes.

------------------------------
BUTTONS
------------------------------

Use one primary button language throughout the application.

Primary button:

**Brutalist Action Tab**

Example:

┌──────────────────┐
│ BOOK TICKETS  →  │
└──────────────────┘

Characteristics:

- Rectangular
- Thick border
- Uppercase label
- Monospace or condensed typography
- Hard offset hover state
- No pill-shaped buttons

Interaction:

Resting:
flat button

Hover:
button shifts -3px / -3px

Active:
button shifts +2px / +2px

Focus:
strong visible outline

Loading:
animated directional indicator

Disabled:
reduced contrast + crossed/blocked indicator

Use the same button family everywhere:

- Book
- Continue
- Login
- Register
- Cancel
- Save
- Delete
- Add Event
- Add Seats
- Search
- Apply Filters

Use variants rather than inventing new button styles.

------------------------------
INPUTS
------------------------------

Use **Brutalist Data Fields**.

Sharp rectangular fields.

Example:

EVENT NAME
┌─────────────────────────────────────┐
│ Enter event name...                 │
└─────────────────────────────────────┘

Characteristics:

- Thick border
- No floating-label gimmicks
- Monospace metadata labels
- Clear focus state
- Error message directly below
- Optional technical field number

------------------------------
FILTERS
------------------------------

Use **Filter Strips** rather than generic dropdown-heavy panels.

Example:

[ ALL ] [ CONCERT ] [ SPORTS ] [ THEATRE ]

DATE
[ TODAY ] [ THIS WEEK ] [ THIS MONTH ]

PRICE
[ ₹0 — ₹500 ] [ ₹500 — ₹1000 ] [ ₹1000+ ]

Filters should feel like physical labels/tabs.

On mobile, convert them into horizontal scrollable filter strips or bottom sheets.

------------------------------
STATUS
------------------------------

Use **Status Stamps**.

Examples:

[ AVAILABLE ]

[ LOW STOCK ]

[ SOLD OUT ]

[ UPCOMING ]

[ STARTED ]

[ CANCELLED ]

Use the same status system everywhere.

==================================================
4. MOTION LANGUAGE
==================================================

Motion is a major part of the experience.

Use cutting-edge web animation tools where appropriate.

Recommended technology:

- React
- Tailwind CSS
- Motion / Framer Motion
- GSAP for advanced timeline/scroll sequences
- Lenis for smooth scrolling if useful
- Rive for interactive layered illustrations
- Three.js / React Three Fiber only where 3D genuinely improves the experience
- CSS transforms for lightweight micro-interactions

Do NOT use every technology just because it exists.

Choose the simplest technology capable of producing each effect.

Motion principles:

- Fast
- Sharp
- Physical
- Directional
- Intentional
- Responsive

Use:

- Clip-path reveals
- Mask animations
- Text splitting/reveal
- Horizontal displacement
- Scale transitions
- Parallax
- Scroll-linked motion
- Magnetic interactions
- Cursor-reactive elements
- Staggered entrances
- Page transitions
- Morphing shapes
- Image displacement
- Ticket/receipt animations

Avoid:

- Slow generic fades everywhere
- Excessive bouncing
- Animation on every element
- Motion that interferes with reading or booking

Respect prefers-reduced-motion.

==================================================
5. HERO EXPERIENCE
==================================================

Create an unforgettable homepage hero.

Do NOT make it a conventional centered SaaS hero.

Create an editorial event-poster composition.

Example:

EVENTS
THAT
MOVE
YOU.

[ SEARCH EVENTS __________________ ]

            ↓

        DISCOVER →

Behind/around the typography:

- Large event poster fragments
- Ticket shapes
- Date labels
- venue coordinates
- moving metadata
- subtle grain
- animated lines
- event codes

Use layered animation.

The hero should feel like multiple physical printed posters moving independently.

Possible implementation:

Layer 1:
background texture

Layer 2:
large typography

Layer 3:
event imagery

Layer 4:
ticket fragments

Layer 5:
metadata labels

Layer 6:
cursor/parallax layer

Layer 7:
interactive CTA

Each layer should have independent movement.

==================================================
6. HOME PAGE
==================================================

Build the homepage as a sequence of visual scenes.

SCENE 01 — HERO

SCENE 02 — FEATURED EVENTS

SCENE 03 — EXPLORE BY CATEGORY

SCENE 04 — TRENDING EVENTS

SCENE 05 — UPCOMING EVENTS

SCENE 06 — FINAL CTA

Each scene should have a distinct composition but use the same design system.

FEATURED EVENTS:

Use horizontally scrolling Event Poster Tiles.

On desktop:

Large horizontal editorial layout.

On mobile:

Horizontal snap-scroll carousel.

Add subtle horizontal movement based on scroll velocity.

==================================================
7. EVENT DISCOVERY
==================================================

Create a powerful event discovery page.

Header:

EVENT INDEX

Below:

Search field

Filter Strip

Sort control

Event results

Use the Event Poster Tile consistently.

Include:

- Event name
- Event code
- Venue
- Category
- Date
- Time
- Ticket price
- Seats available
- Booking status

Search must support:

- Name
- Venue
- Category
- Date range
- Price range

These correspond directly to the assessment requirements.

==================================================
8. EVENT DETAIL PAGE
==================================================

Do NOT use a generic two-column SaaS layout.

Create an editorial event page.

Large event poster:

EVENT
042

CONCERT

Then:

EVENT TITLE

SATURDAY
18 DECEMBER 2026
07:30 PM

VENUE
AHMEDABAD

Price:

FROM
₹799

Availability:

[ 127 SEATS AVAILABLE ]

Primary action:

[ BOOK TICKETS → ]

Below:

ABOUT THE EVENT

EVENT INFORMATION

VENUE

DATE / TIME

CATEGORY

TICKET PRICE

SEAT AVAILABILITY

The booking action should remain visible on desktop.

On mobile, use a sticky bottom booking action.

==================================================
9. BOOKING EXPERIENCE
==================================================

The assessment specifies booking by number of tickets.

Therefore do NOT unnecessarily invent a complex seat-selection system if the API only supports ticket quantity.

Create a beautiful ticket quantity selector.

Example:

TICKETS

       −       02       +

AVAILABLE
127

TOTAL
₹1,598

[ CONTINUE → ]

The quantity must:

- Never go below 1
- Never exceed available seats
- Immediately update total
- Clearly display availability
- Prevent invalid booking

If the event is sold out:

[ SOLD OUT ]

The Book button must be disabled.

If the event has already started:

[ EVENT STARTED ]

The Book button must be disabled.

These states are explicitly required by the assessment.

==================================================
10. BOOKING CONFIRMATION
==================================================

After successful booking, create a dramatic ticket-generation animation.

Use a layered physical-ticket metaphor.

Animation sequence:

1. Background locks
2. Booking status appears
3. Ticket outline draws itself
4. Event information slides into place
5. Ticket number appears
6. QR-like visual appears
7. Confirmation stamp hits the ticket
8. Ticket settles with a subtle physical movement

Final ticket:

┌─────────────────────────────────┐
│ EVENT 042                       │
│                                 │
│ EVENT NAME                      │
│                                 │
│ SAT 18 DEC                      │
│ 07:30 PM                        │
│                                 │
│ AHMEDABAD                       │
│                                 │
│ TICKETS 02                      │
│                                 │
│ TOTAL ₹1598                     │
│                                 │
│ BOOKING #BK-00142               │
│                                 │
│             ████████            │
│             QR CODE             │
└─────────────────────────────────┘

==================================================
11. MY BOOKINGS
==================================================

Create:

MY BOOKINGS

Tabs:

[ UPCOMING ]
[ PAST ]
[ CANCELLED ]

Each booking uses a **Booking Ticket Strip**.

Do not create another unrelated card style.

The booking ticket should visually derive from the Event Poster Tile.

Display:

- Event
- Event code
- Date
- Venue
- Number of tickets
- Total price
- Booking date/time
- Status

For cancellable bookings:

[ CANCEL BOOKING ]

For past events:

No cancellation action.

For cancelled bookings:

[ CANCELLED ]

==================================================
12. CANCELLATION UX
==================================================

Cancellation must feel deliberate.

Click:

[ CANCEL BOOKING ]

Open a brutalist confirmation panel.

CANCEL BOOKING?

EVENT:
EVENT NAME

TICKETS:
02

TOTAL:
₹1598

[ KEEP BOOKING ]
[ CANCEL BOOKING ]

After success:

- Show cancellation animation
- Update status
- Update available seat count
- Move booking into cancelled section
- Show success notification

A booking cannot be cancelled twice.

Only the owner of the booking should see cancellation functionality.

==================================================
13. AUTHENTICATION
==================================================

Create:

LOGIN

REGISTER

Use the same Brutalist Data Fields and Brutalist Action Tabs.

Login page should feel like an event access gate.

Example:

ACCESS
THE
EVENTS

EMAIL
[________________________]

PASSWORD
[________________________]

[ ENTER PLATFORM → ]

Register:

CREATE
YOUR
PASS

Keep authentication visually simple.

Do not compromise usability for aesthetics.

==================================================
14. ADMIN EXPERIENCE
==================================================

Create a separate admin area using the SAME design system.

Do not create a completely different UI.

Admin pages:

- Dashboard
- Events
- Add Event
- Edit Event
- Add Seats
- Delete Event

Dashboard:

EVENT CONTROL CENTER

Display:

TOTAL EVENTS
UPCOMING EVENTS
TICKETS AVAILABLE
RECENT BOOKINGS

Events table/list:

EVENT CODE
NAME
CATEGORY
DATE
PRICE
SEATS
STATUS
ACTIONS

Actions:

[ EDIT ]
[ ADD SEATS ]
[ DELETE ]

==================================================
15. ADMIN ADD EVENT
==================================================

Fields:

Event code
Event name
Venue
Category
Date
Time
Ticket price
Seats available

Use Brutalist Data Fields.

Validation:

Event code must be unique.

Show a clear error if duplicate.

Do not allow invalid event data.

==================================================
16. ADD SEATS
==================================================

Create a focused interaction.

ADD SEATS

CURRENT:
127

ADD:
[ 50 ]

NEW TOTAL:
177

[ ADD SEATS → ]

Animate the number change.

==================================================
17. DELETE EVENT
==================================================

Use a destructive confirmation.

DELETE EVENT?

EVENT 042
EVENT NAME

This action cannot be undone.

[ KEEP EVENT ]
[ DELETE EVENT ]

Use the destructive button variant.

==================================================
18. EMPTY STATES
==================================================

Design intentional empty states.

Example:

NO UPCOMING EVENTS

The event calendar is currently quiet.

[ EXPLORE ALL EVENTS → ]

Do not use generic "No data found".

==================================================
19. LOADING STATES
==================================================

Use brutalist skeletons.

Avoid generic circular spinners everywhere.

For event loading:

EVENT 042
████████████████

████████████

████████
████████

Use animated scanline/offset movement.

==================================================
20. ERROR STATES
==================================================

Errors must be understandable.

Example:

BOOKING FAILED

Not enough seats available.

AVAILABLE:
1

REQUESTED:
3

[ CHANGE TICKETS → ]

Never expose raw backend errors directly to users.

==================================================
21. RESPONSIVE DESIGN
==================================================

Desktop:

- Large editorial compositions
- Multi-column event grid
- Large typography
- Scroll-driven scenes

Tablet:

- Reduced typography
- Adaptive grid
- Horizontal event strips

Mobile:

- Single-column layout
- Horizontal event poster carousel
- Sticky booking CTA
- Bottom-sheet filters
- Large touch targets
- No tiny controls
- No horizontal page overflow

The mobile version must feel intentionally designed, not like a compressed desktop version.

==================================================
22. ACCESSIBILITY
==================================================

Despite the brutalist visual language:

- Maintain WCAG-conscious contrast
- Keyboard navigation
- Visible focus states
- Semantic HTML
- ARIA where appropriate
- Screen-reader labels
- Reduced motion support
- Touch-friendly targets

Animations must never be required to understand content.

==================================================
23. PERFORMANCE
==================================================

Do not sacrifice performance for visual effects.

Use:

- Lazy-loaded images
- Optimized assets
- CSS transforms
- GPU-friendly animations
- IntersectionObserver
- Code splitting where appropriate
- Lazy loading for heavy 3D/Rive assets
- Avoid unnecessary re-renders

Three.js should only be introduced if it provides meaningful visual value.

==================================================
24. COMPONENT SYSTEM
==================================================

Create a reusable component architecture.

Core components:

BrutalistNavbar
BrutalistFooter

EventPosterTile
EventPosterImage
EventMetadata
EventStatusStamp
EventPrice
EventCategoryLabel

BrutalistButton
BrutalistIconButton
BrutalistInput
BrutalistSelect
BrutalistDateInput

FilterStrip
FilterChip

TicketQuantitySelector
BookingTicket
BookingStatusStamp

ConfirmationPanel
Modal
Toast
BottomSheet

PageTransition
ScrollReveal
ParallaxLayer

LoadingSkeleton
EmptyState
ErrorState

AdminTable
AdminStatBlock

Do not create duplicate components for visually identical purposes.

==================================================
25. DESIGN TOKENS
==================================================

Create centralized design tokens.

Include:

Colors
Typography
Spacing
Borders
Border widths
Shadows
Animation durations
Easing
Breakpoints
Z-index
Motion intensity

The entire product must derive from these tokens.

==================================================
26. LAYERED MOTION SYSTEM
==================================================

For major visual scenes, structure artwork into independent layers.

Example:

HeroScene
│
├── BackgroundLayer
├── GrainLayer
├── TypographyLayer
├── PosterLayer
├── TicketLayer
├── MetadataLayer
├── DecorativeLayer
└── InteractionLayer

Each layer may respond differently to:

- Scroll
- Cursor movement
- Hover
- Click
- Page transition

Do not animate everything equally.

Create depth through different motion amplitudes.

Example:

Background:
2px movement

Poster:
8px movement

Ticket:
15px movement

Foreground typography:
4px movement

==================================================
27. MICROINTERACTIONS
==================================================

Create consistent microinteraction rules.

Event tile hover:

Image:
slight scale

Metadata:
small directional shift

Border:
offset

CTA:
moves toward user

Button hover:

X:
-3px

Y:
-3px

Shadow:
increases

Button active:

X:
+2px

Y:
+2px

Shadow:
decreases

Favorite:

Use a sharp icon transformation.

Quantity:

Use directional number transition.

Filters:

Use quick horizontal movement.

==================================================
28. CURSOR INTERACTION
==================================================

Desktop only.

Create a subtle custom cursor system.

Possible states:

Default
Hoverable
Clickable
Drag
View

Do not create an oversized distracting cursor.

On mobile, disable custom cursor.

==================================================
29. PAGE TRANSITIONS
==================================================

Use directional page transitions.

Example:

Home → Event:

Large event poster expands into the event detail page.

Event → Booking:

Event information compresses toward the booking panel.

Booking → Confirmation:

Ticket emerges from the booking interface.

Use shared visual elements where possible.

==================================================
30. FINAL EXPERIENCE
==================================================

The final application should feel like:

"A digital event ticketing terminal built by a cutting-edge creative studio."

It must simultaneously communicate:

- Events
- Movement
- Tickets
- Access
- Time
- Location
- Urgency

Do not let visual experimentation hide functionality.

The user should always immediately understand:

WHERE AM I?
WHAT EVENT AM I VIEWING?
HOW MANY TICKETS AM I BOOKING?
HOW MUCH WILL IT COST?
WHAT HAPPENS NEXT?

==================================================
31. TECHNICAL CONSTRAINT
==================================================

The assessment requires:

- HTML5
- CSS3
- Tailwind CSS
- React

Respect those requirements.

Use additional libraries only when they provide clear value.

Recommended:

- Motion
- GSAP
- Lenis
- Rive
- React Three Fiber / Three.js when justified

Do not introduce unnecessary dependencies.

==================================================
32. IMPLEMENTATION ORDER
==================================================

Build in this order:

PHASE 1
Design tokens + typography + global CSS

PHASE 2
BrutalistButton
BrutalistInput
StatusStamp
FilterStrip

PHASE 3
EventPosterTile

PHASE 4
Navbar + global layout

PHASE 5
Homepage

PHASE 6
Event discovery/search/filtering

PHASE 7
Event details

PHASE 8
Ticket quantity booking

PHASE 9
Booking confirmation/ticket

PHASE 10
My Bookings + cancellation

PHASE 11
Authentication

PHASE 12
Admin dashboard

PHASE 13
Admin event CRUD

PHASE 14
Motion polish

PHASE 15
Responsive polish

PHASE 16
Accessibility

PHASE 17
Performance optimization

PHASE 18
Final QA

==================================================
33. IMPORTANT
==================================================

Do not begin by creating random screens.

First establish:

1. Design system
2. UI primitives
3. Event Poster Tile
4. Brutalist Button
5. Status Stamp
6. Input system
7. Motion language

Then compose pages from those primitives.

Every page must look like it belongs to the SAME product.

The final result should be visually distinctive enough to stand out in an engineering assessment while remaining professional enough to be considered a real commercial product.

Prioritize functional correctness first, then visual sophistication.

Do not sacrifice the assessment requirements for visual effects.

### Why I chose this structure

The important part is that I **didn't just say "use brutalism."** I made the design language systematic.

Your assessment only requires a user to select a **number of tickets**, not individual seats, so I would avoid building a complicated seat-map system that isn't supported by the provided API specification. The assessment says `POST /api/events/:id/book` accepts a ticket count and reduces available seats accordingly. 

Likewise, the **Event Poster Tile** becomes your visual equivalent of a design-system component. Every event—homepage, search, related events, admin listing—uses the same fundamental visual object. That will make the project feel much more intentional.

And the **Brutalist Action Tab** does the same for buttons. You're not ending up with 12 different button styles.

### One particularly important point for the assessment

Because this is an **Incubyte TDD assessment**, don't let Codex focus exclusively on the UI. The assignment explicitly expects tests before implementation and a visible Red → Green → Refactor pattern in the commit history. 

It also requires the AI usage to be documented, including the AI tools used, how they were used, and the complete AI chat history in `prompts/`.  Event Ticket Booking System Incubyte Assessment.pdf

So I'd use the prompt above as the **UI/design master prompt**, but keep your development process separately structured around the assessment's TDD requirement.
}
