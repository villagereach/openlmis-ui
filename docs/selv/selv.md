# SELV Features

SELV opens in Portuguese with the SELV crest. The sign-in page shows the system name above the form, the crest beside it and a language picker in its corner. You can switch between Portuguese and English;
the app remembers your choice. The pages you can use depend on your permissions. Unpack and
One Network are unavailable, and profile notifications offer Email only.

## Stock Work

In Adjustments, Issue and Receive, choose My Facility or Supervised, select a facility and
program, then Search. The editor title identifies the facility and program. Supervised stock
work needs a connection and does not save drafts on this device. Home-facility work keeps its
offline downloads, drafts and submission queue. See [Working Offline](../working-offline/working-offline.md).

When your deployment sets an Issue or Receive reason, every editable line uses that reason
and you cannot change it. Comments remain available. Existing editable drafts adopt the reason;
already queued or submitted events keep their original reason.

Physical Inventory shows drafts and submitted counts by program. Open a draft to continue,
or print a submitted inventory. History needs a connection. Select eligible products with zero
stock and choose Deactivate Selected to deactivate their stock cards and lots. Save and Submit
warn if a new lot code already exists, so you can review it before continuing. Delete Draft
removes the draft after confirmation.

## Requisitions And Approval

Search requisitions across facilities without choosing a facility first. Approval filters
include Facility, Processing Schedule and Processing Period. Product grids start at 25 rows,
and the header shows the facility's own region.

Requisitions show available cold chain capacity and order volume in litres. When the order
exceeds capacity, both values are highlighted and Submit, Authorize and Approve warn about the
excess. A capacity lookup failure is shown but does not stop those actions.

Batch Approve shows a district summary for a program and period, with stock, requested quantities
and costs. Approve a district or all districts directly, or use Edit to review its requisitions
and open selected records in the batch editor. Approval starts without another confirmation.
If only some records succeed, review the reported failures before trying again. The district
summary needs a connection; saved requisitions and approval batches keep their offline support.

## Shipments And Reports

Shipment quantities can be entered in packs or doses when your deployment offers that choice.
Doses convert to packs using the product's rounding settings. At least one product must have a
quantity greater than zero before you can confirm a shipment.

Confirm Shipment asks for a shipment date and optional packing and transport details. The date
cannot be later than today or earlier than the supplier's latest submitted physical inventory.
If there is no inventory, a warning asks you to perform one. SELV's current server records its
own shipment timestamp even though the form sends your chosen date.

View Orders adds schedule and period filters and the Creating status. Manage Proof Of Delivery
adds status and period filters, status sorting and period dates. Requisition, stock, inventory,
order and proof of delivery PDFs use SELV's report layouts. In reports with both choices,
Facility excludes Geographic Zone and Facility Type; clear your choice to use the other filters.

## Administration

Supply Lines lets authorized users add, edit and delete supply lines. The program cannot be
changed when editing an existing line. Valid Sources and Valid Destinations can be filtered by
geographic zone. Products have optional storage temperature limits and net volume.

Exchange Rate shows the current MZN per USD rate, who entered it and its history. Authorized
users can enter a new rate. Cold Chain Equipment inventory offers Delete with confirmation
when you have permission to edit that equipment.

DHIS2 lets authorized users manage servers, add scheduled datasets, map data elements and
periods, and synchronize selected facilities for a mapped period. Leave the password blank when
editing a server to keep its current password. Period mapping needs additional permission;
synchronization offers only facilities you are allowed to send.

Deleting a supply line, equipment item or DHIS2 record asks for confirmation. If the server
refuses, the confirmation closes and a toast explains the failure; the record remains.
