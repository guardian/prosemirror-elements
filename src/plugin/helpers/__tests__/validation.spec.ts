import { createDynamicField } from "../../fieldViews/DynamicFieldView";
import { createDefaultRichTextField } from "../../fieldViews/RichTextFieldView";
import {
  createElementValidator,
  createValidator,
  jsonValidator,
  maxLength,
  required,
} from "../validation";

describe("Validation helpers", () => {
  describe("dynamic field JSON validation", () => {
    const validate = createElementValidator({
      customData: createDynamicField({
        validators: [jsonValidator],
      }),
    });

    it.each([undefined, "", "{}", ' {"value":1} ', "[]", "null", "123"])(
      "accepts optional or valid JSON: %s",
      (customData) => {
        expect(validate({ customData })?.customData).toEqual([]);
      }
    );

    it.each([" ", '{"value":', "not JSON"])(
      "warns for invalid JSON: %s",
      (customData) => {
        const errors = validate({ customData })?.customData;
        expect(errors).toHaveLength(1);
        expect(errors?.[0].error).toMatch(/^Invalid JSON:/);
        expect(errors?.[0].message).toBe(errors?.[0].error);
        expect(errors?.[0].level).toBe("WARN");
      }
    );

    it("runs supplied validators in addition to JSON validation", () => {
      const customValidator = jest.fn(() => [
        { error: "Custom", message: "Custom error", level: "ERROR" as const },
      ]);
      const validateWithCustom = createElementValidator({
        customData: createDynamicField({
          validators: [jsonValidator, required(), customValidator],
        }),
      });

      expect(validateWithCustom({ customData: "" })?.customData).toEqual([
        {
          error: "Required",
          message: "customData is required",
          level: "ERROR",
        },
        { error: "Custom", message: "Custom error", level: "ERROR" },
      ]);
      const errors = validateWithCustom({ customData: "invalid" })?.customData;
      expect(errors).toHaveLength(2);
      expect(errors?.[0].error).toMatch(/^Invalid JSON:/);
      expect(errors?.[1].error).toBe("Custom");
      expect(customValidator).toHaveBeenLastCalledWith("invalid", "customData");
    });
  });

  describe("createValidator", () => {
    it("should receive a validation map, and return the results of validators", () => {
      const validator = createValidator({
        field1: [maxLength(5)],
        field2: [maxLength(5)],
      });
      const result = validator({
        field1: "OK!",
        field2: "Not OK!",
      });

      expect(result).toEqual({
        field1: [],
        field2: [
          {
            error: "Too long: 7/5",
            message: "field2 is too long: 7/5",
            level: "ERROR",
          },
        ],
      });
    });

    it("should receive a validation map, and return the results of multiple validators per field", () => {
      const validator = createValidator({
        field1: [required(), maxLength(5)],
      });

      const result = validator({
        field1: "",
      });

      expect(result).toEqual({
        field1: [
          { error: "Required", message: "field1 is required", level: "ERROR" },
        ],
      });
    });

    it("should receive a validation map, and return the results of validators for partial data", () => {
      const validator = createValidator({
        field1: [maxLength(5)],
        field2: [required()],
      });
      const result = validator({
        field1: "OK!",
      });

      expect(result).toEqual({
        field1: [],
        field2: [
          { error: "Required", message: "field2 is required", level: "ERROR" },
        ],
      });
    });

    it("should receive a validation map, and return the results of validators where the field is an empty array", () => {
      const validator = createValidator({
        field1: [required()],
      });
      const result = validator({
        field1: [],
      });

      expect(result).toEqual({
        field1: [
          { error: "Required", message: "field1 is required", level: "ERROR" },
        ],
      });
    });
  });

  describe("validateWithFieldAndElementValidators", () => {
    it("should be able to validate with an element validator", () => {
      const fieldDescriptions = {
        field1: createDefaultRichTextField(),
        field2: createDefaultRichTextField(),
      };

      const elementValidator = createValidator({
        field1: [maxLength(5)],
        field2: [maxLength(5)],
      });

      const validator = createElementValidator(
        fieldDescriptions,
        elementValidator
      );

      const result = validator({
        field1: "OK!",
        field2: "Not OK!",
      });

      expect(result).toEqual({
        field1: [],
        field2: [
          {
            error: "Too long: 7/5",
            message: "field2 is too long: 7/5",
            level: "ERROR",
          },
        ],
      });
    });
    it("should be able to validate with a field validators", () => {
      const fieldDescriptions = {
        field1: createDefaultRichTextField([maxLength(5)]),
        field2: createDefaultRichTextField([maxLength(5)]),
      };

      const validator = createElementValidator(fieldDescriptions);

      const result = validator({
        field1: "OK!",
        field2: "Not OK!",
      });

      expect(result).toEqual({
        field1: [],
        field2: [
          {
            error: "Too long: 7/5",
            message: "field2 is too long: 7/5",
            level: "ERROR",
          },
        ],
      });
    });
    it("should be able to validate with a mix of validators", () => {
      const fieldDescriptions = {
        field1: createDefaultRichTextField([maxLength(5)]),
        field2: createDefaultRichTextField(),
      };

      const elementValidator = createValidator({
        field2: [maxLength(5)],
      });

      const validator = createElementValidator(
        fieldDescriptions,
        elementValidator
      );

      const result = validator({
        field1: "Not OK!",
        field2: "Not OK!",
      });

      expect(result).toEqual({
        field1: [
          {
            error: "Too long: 7/5",
            message: "field1 is too long: 7/5",
            level: "ERROR",
          },
        ],
        field2: [
          {
            error: "Too long: 7/5",
            message: "field2 is too long: 7/5",
            level: "ERROR",
          },
        ],
      });
    });
  });
});
