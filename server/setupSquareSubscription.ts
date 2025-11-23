import { locationsApi, catalogApi } from "./square";

async function setupSquareSubscription() {
  try {
    // Step 1: Get location ID
    console.log("Getting Square location...");
    const { result } = await locationsApi.listLocations();
    
    if (!result.locations || result.locations.length === 0) {
      throw new Error("No locations found in Square account");
    }
    
    const location = result.locations[0];
    console.log(`✓ Found location: ${location.name} (ID: ${location.id})`);
    
    // Step 2: Create subscription plan
    console.log("\nCreating subscription plan...");
    const { result: planResult } = await catalogApi.upsertCatalogObject({
      idempotencyKey: "tattoo-designer-premium-plan-v1",
      object: {
        type: "SUBSCRIPTION_PLAN",
        id: "#premium-plan",
        subscriptionPlanData: {
          name: "Premium Tattoo Designer",
          phases: [
            {
              cadence: "MONTHLY",
              periods: 1,
              recurringPriceMoney: {
                amount: BigInt(499), // $4.99 in cents
                currency: "USD",
              },
              ordinal: BigInt(0),
            },
          ],
        },
      },
    });
    
    const subscriptionPlan = planResult.catalogObject;
    console.log(`✓ Created subscription plan: ${subscriptionPlan?.id}`);
    
    // Step 3: Create subscription plan variation
    console.log("\nCreating subscription variation...");
    const { result: variationResult } = await catalogApi.upsertCatalogObject({
      idempotencyKey: "tattoo-designer-variation-v1",
      object: {
        type: "SUBSCRIPTION_PLAN_VARIATION",
        id: "#premium-variation",
        subscriptionPlanVariationData: {
          name: "Monthly Premium",
          phases: [
            {
              cadence: "MONTHLY",
              pricing: {
                type: "STATIC",
                priceMoney: {
                  amount: BigInt(499), // $4.99
                  currency: "USD",
                },
              },
              ordinal: BigInt(0),
            },
          ],
          subscriptionPlanId: subscriptionPlan?.id,
        },
      },
    });
    
    const variation = variationResult.catalogObject;
    console.log(`✓ Created variation: ${variation?.id}`);
    
    console.log("\n✅ Setup complete!");
    console.log(`\nLocation ID: ${location.id}`);
    console.log(`Plan ID: ${subscriptionPlan?.id}`);
    console.log(`Variation ID: ${variation?.id}`);
    
    return {
      locationId: location.id,
      planId: subscriptionPlan?.id,
      variationId: variation?.id,
    };
  } catch (error) {
    console.error("Error setting up Square:", error);
    throw error;
  }
}

setupSquareSubscription();
