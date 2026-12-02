import assert from "node:assert/strict";
import { Types } from "mongoose";
import { Booking } from "../models/Booking";
import { bookingSchema, bookingStatusSchema } from "../utils/schemas";
import { calculateApproximateAmount, distanceInKm, getFreshCoordinates } from "../utils/distance";

async function runBookingRuleTests() {
  const manualLocationBooking = new Booking({
    code: "RAA-TEST1",
    customer: new Types.ObjectId(),
    serviceType: "Other",
    status: "Waiting for mechanic",
    statusHistory: [{
      status: "Waiting for mechanic",
      changedAt: new Date(),
      changedBy: new Types.ObjectId(),
    }],
    customerLocation: { address: "Manual address" },
  });
  await manualLocationBooking.validate();
  assert.equal(manualLocationBooking.customerLocation?.coordinates, undefined);
  assert.equal(manualLocationBooking.estimate, undefined);

  const newBookingBody = {
    vehicleType: "car" as const,
    vehicleName: "City",
    registrationNumber: "KA01AB1234",
    problemCategory: "Engine problem" as const,
    faultDescription: "Engine stalls while idling",
    customerLocation: { address: "Main Road" },
  };
  const validBookingPhones = [
    ["+919876543210", "+919876543210"],
    ["+91 98765 43210", "+919876543210"],
    ["+1 (415) 555-2671", "+14155552671"],
    ["44 20 7946 0958", "442079460958"],
    ["(020) 7946-0958", "02079460958"],
  ];
  for (const [formattedPhone, normalizedPhone] of validBookingPhones) {
    const result = bookingSchema.safeParse({
      body: { ...newBookingBody, customerPhone: formattedPhone },
    });
    assert.equal(result.success, true, `Booking must accept ${formattedPhone}`);
    if (result.success) {
      assert.equal(result.data.body.customerPhone, normalizedPhone);
    }
  }

  for (const customerPhone of [
    "+1 415 ABC 2671",
    "+ (---)",
    "123456",
    "1234567890123456",
    "44+20 7946 0958",
    "1" + " ".repeat(24) + "234567",
    "1 (415 555-2671",
  ]) {
    const result = bookingSchema.safeParse({
      body: { ...newBookingBody, customerPhone },
    });
    assert.equal(result.success, false, `Booking must reject ${customerPhone}`);
  }

  assert.equal(
    bookingSchema.safeParse({ body: { ...newBookingBody, customerPhone: "" } }).success,
    false,
    "Booking phone is required for new requests",
  );

  const incompleteBooking = bookingSchema.safeParse({
    body: {
      vehicleType: "car",
      vehicleName: "City",
      registrationNumber: "KA01AB1234",
      problemCategory: "Engine problem",
      customerLocation: { address: "Main Road" },
    },
  });
  assert.equal(incompleteBooking.success, false);

  const legacyBooking = bookingSchema.safeParse({
    body: {
      serviceType: "Battery Jump Start",
      notes: "Jump start needed",
      customerLocation: {
        address: "Main Road",
        coordinates: [77.6, 12.9],
      },
    },
  });
  assert.equal(legacyBooking.success, true);

  assert.equal(bookingStatusSchema.safeParse({
    body: { status: "Work completed" },
  }).success, false);
  assert.equal(bookingStatusSchema.safeParse({
    body: { status: "Work completed", finalServiceAmount: 0 },
  }).success, true);
  assert.equal(bookingStatusSchema.safeParse({
    body: { status: "Mechanic travelling", finalServiceAmount: 100 },
  }).success, false);

  assert.equal(distanceInKm(), null);
  assert.equal(getFreshCoordinates({ coordinates: [77.6, 12.9] }), undefined);
  assert.deepEqual(
    getFreshCoordinates({ coordinates: [77.6, 12.9], updatedAt: new Date() }),
    [77.6, 12.9],
  );
  const distance = distanceInKm([0, 0], [1, 0]);
  assert.ok(distance !== null && distance > 111 && distance < 112);
  if (distance === null) throw new Error("Expected distance between known coordinates.");
  assert.equal(calculateApproximateAmount(distance, 300, 40), 4747.8);

  console.log("Booking validation and location-based estimate tests passed.");
}

runBookingRuleTests().catch((error: unknown) => {
  console.error("Booking rule tests failed:", error);
  process.exitCode = 1;
});
