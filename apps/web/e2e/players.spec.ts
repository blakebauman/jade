import { expect, type Page, test } from "@playwright/test";
import { openLanding } from "./helpers.ts";

/** A family with one kid, Maya, and a player called Sam who was added as a kid. */
async function family(page: Page) {
	await openLanding(page);
	const headers = { Origin: new URL(page.url()).origin };
	await page.request.post("/api/auth/sign-up/email", {
		headers,
		data: { email: `players-${crypto.randomUUID()}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	const add = async (data: object) => (await (await page.request.post("/api/children", { headers, data })).json()).id as string;
	const sam = await add({ name: "Sam", grade: 5 });
	const maya = await add({ name: "Maya", grade: 4 });
	return { headers, sam, maya };
}

test("a parent added as a kid can be switched, and is left out of what's about the kids", async ({ page }) => {
	const { sam } = await family(page);
	await page.goto(`/parent/kids?edit=${sam}`);
	await expect(page.getByRole("heading", { name: "Learn and Play" })).toBeVisible();
	await page.getByRole("button", { name: "Parent", exact: true }).click();
	const parents = page.getByRole("region", { name: "Parents" });
	await expect(parents.getByRole("heading", { name: "Sam", exact: true })).toBeVisible();
	await expect(parents.getByLabel("Grade")).toHaveCount(0);
	await expect(page.getByRole("heading", { name: "Learn and Play" })).toHaveCount(0);
	await expect(page.getByRole("region", { name: "Kids" }).getByRole("heading", { name: "Maya" })).toBeVisible();

	await page.goto("/parent");
	await expect(page.getByText(/^1 child ·/).or(page.getByText("Start a spelling list", { exact: false }))).toBeVisible();
	await expect(page.getByRole("link", { name: "Maya’s progress" })).toBeVisible();
	await expect(page.getByRole("link", { name: "Sam’s progress" })).toHaveCount(0);

	// Still a player: after the kids.
	await page.goto("/profiles");
	await expect(page.getByRole("listitem")).toHaveText([/Maya/, /Sam/]);
});

test("a new list starts with the only kid chosen, and a parent can join in", async ({ page }) => {
	const { headers, sam } = await family(page);
	await page.request.patch(`/api/children/${sam}`, { headers, data: { role: "parent" } });
	await page.goto("/parent/lists/new");
	const maya = page.getByRole("button", { name: "Maya", exact: true });
	const parent = page.getByRole("button", { name: "Sam", exact: true });
	await expect(maya).toHaveAttribute("aria-pressed", "true");
	await expect(parent).toHaveAttribute("aria-pressed", "false");
	await maya.click();
	await expect(maya).toHaveAttribute("aria-pressed", "false");
	await maya.click();
	await parent.click();
	await page.getByLabel("List name").fill("Week 7");
	await page.getByRole("button", { name: "Paste" }).click();
	await page.getByPlaceholder("1. believe", { exact: false }).fill("believe");
	await page.getByRole("button", { name: "Add these words" }).click();
	await page.getByRole("button", { name: "Save list" }).click();
	await expect(page.getByText("Maya and Sam can practice it now", { exact: false })).toBeVisible();
});

test("adding a parent asks for no grade", async ({ page }) => {
	await family(page);
	await page.goto("/parent/kids");
	await page.getByRole("button", { name: "Add a player" }).click();
	await expect(page.getByLabel("Grade")).toBeVisible();
	await page.getByRole("button", { name: "Parent", exact: true }).click();
	await expect(page.getByLabel("Grade")).toHaveCount(0);
	const gender = page.getByRole("combobox", { name: "Gender (optional)" });
	await expect(gender).toHaveValue("neutral");
	await gender.selectOption({ label: "Male" });
	await page.getByLabel("First name").fill("Alex");
	await page.getByRole("button", { name: "Add player" }).click();
	await expect(page.getByRole("region", { name: "Parents" }).getByRole("heading", { name: "Alex" })).toBeVisible();
	await page.getByRole("button", { name: "Edit Alex" }).click();
	await expect(gender).toHaveValue("boy");
});

test("each player can switch back to a neutral studio", async ({ page }) => {
	const { sam, maya } = await family(page);
	const gender = page.getByRole("combobox", { name: "Gender (optional)" });
	await page.goto(`/parent/kids?edit=${sam}`);
	await gender.selectOption({ label: "Girl" });
	await expect(gender).toHaveValue("girl");
	await page.goto(`/parent/kids?edit=${maya}`);
	await expect(gender).toHaveValue("neutral");
	await page.goto(`/parent/kids?edit=${sam}`);
	await expect(gender).toHaveValue("girl");
	await gender.selectOption("neutral");
	await expect(gender).toHaveValue("neutral");
	await page.reload();
	await expect(gender).toHaveValue("neutral");
});
