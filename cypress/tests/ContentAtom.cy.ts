import { getElementRichTextField, visitRoot } from "../helpers/editor";

describe("Content atom dynamic schema demo", () => {
  beforeEach(visitRoot);
  afterEach(() => cy.clearLocalStorage());

  it("loads mocked fields, populates saved values and exports edited customData", () => {
    const selectAll = Cypress.platform === "darwin" ? "{meta}a" : "{ctrl}a";
    cy.contains("button", "Add Dynamic schema atom").click();

    getElementRichTextField("heading").should("have.text", "Default heading");
    getElementRichTextField("details")
      .find("strong")
      .should("have.text", "rich text");
    cy.contains("summary", "Developer settings")
      .parent("details")
      .should("not.have.attr", "open");
    getElementRichTextField("configuration").should("not.be.visible");
    cy.contains("summary", "Developer settings").click();
    getElementRichTextField("configuration")
      .scrollIntoView()
      .should("be.visible")
      .and("have.text", "standard");
    getElementRichTextField("developerNotes")
      .scrollIntoView()
      .should("be.visible")
      .and("have.text", "Saved developer notes.");
    getElementRichTextField("heading")
      .focus()
      .should("be.focused")
      .type(selectAll)
      .type("An edited heading")
      .should("have.text", "An edited heading");
    getElementRichTextField("details")
      .focus()
      .should("be.focused")
      .type(selectAll)
      .type("Edited details");
    getElementRichTextField("heading").should("have.text", "An edited heading");
    getElementRichTextField("details").should("have.text", "Edited details");

    cy.get("#content-data").should(($data) => {
      const elements = JSON.parse($data.text()) as Array<{
        fields: Record<string, string>;
      }>;
      const atom = elements.find(
        ({ fields }) => fields.id === "demo/dynamic-schema-atom"
      );
      expect(atom, "exported dynamic schema atom").to.exist;
      expect(JSON.parse(atom?.fields.customData ?? "")).to.deep.equal({
        heading: "An edited heading",
        details: "<p>Edited details</p>",
        configuration: "standard",
        developerNotes: "<p>Saved developer notes.</p>",
      });
    });
  });

  it("leaves existing atom examples without custom fields", () => {
    cy.contains("button", "Add Recipe atom").click();
    cy.contains("button", "Add Interactive atom").click();
    cy.contains("button", "Add Dynamic schema atom").click();

    getElementRichTextField("heading").should("have.length", 1);
    getElementRichTextField("details").should("have.length", 1);
  });
});
