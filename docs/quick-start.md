# Adding a new element using ProseMirror Elements
## Description
The purpose of this document is to give a quick and easy guide to creating an `Element` using prosemirror-elements.

We'll do this using React and Typescript, with the functions, types and React components that prosemirror-elements gives us for free.

### What is an Element?
Modelling non-text content in Prosemirror can be tricky. Prosemirror-elements provides a new kind of entity, an Element, that makes this task easier. Elements contain user-defined Fields that can model many different kinds of content, including rich text fields and arbitrary data.

### An Element and its Fields are represented as first class citizens of the Prosemirror schema – for example, nested rich text fields play nicely with collaborative editing.

### Prosemirror-elements provides a way of expressing an Element and its Fields in the UI framework of your choice, and we provide React bindings as a default.
### What is a Field?
Each Element is made up of Fields, which represent a data type – for example, text, rich text, or custom data types. 

For example, a Pullquote Element might contain the following fields:

A richText field for styled pullquote content.
A text field for the attribution.
A custom field, role, containing type `string` to indicate the pullquote’s presentation.
A custom field, isMandatory, containing type `boolean` to indicate whether the pullquote should always be displayed.
## Example: creating a pullquote Element in React
By convention, there are two parts to defining an Element – specifying its data requirements, and specifying its UI.

An Element specification is a plain Javascript object, where the key is the name of the field, and the value is the field type. `prosemirror-elements` provides creator functions for Fields (e.g. `createTextField`, `createRichTextField`), to provide the right type. For the pullquote described above, this might look like:
```ts
import { createCustomDropdownField } from "../../plugin/fieldViews/CustomFieldView";
import { createRichTextField } from "../../plugin/fieldViews/RichTextFieldView";
import { createTextField } from "../../plugin/fieldViews/TextFieldView";
import { maxLength, required } from "../../plugin/helpers/validation";
 
export const pullquoteFields = {
 content: createRichTextField({
   validators: [
     // Fields can specify how to validate their data
     required("Pullquote cannot be empty"),
     maxLength(1000, "Pullquote is too long", "ERROR"),
   ],
   // They can also specify some presentation options for convenience
   placeholder: "Enter a pull quote here",
 }),
 attribution: createTextField({
   placeholder: "Enter attribution here",
 }),
 role: createCustomDropdownField("supporting", [
   { text: "supporting (default)", value: "supporting" },
   { text: "inline", value: "inline" },
   { text: "showcase", value: "showcase" },
 ]),
};
```
That wraps up the data requirements – now we’ll need to specify a UI for this Element.

Let’s use React to achieve this. We have a convenient helper for providing a React UI, `createReactElementSpec`, which receives two arguments: the Field Description, and a React Component that describes how the Element should be rendered:
```ts
const pullquoteElement = createReactElementSpec(
 pullquoteFields,
 // We'll define our React component here
)
```

The Component will receive three React props, fields, errors, and fieldValues:
```ts
const pullquoteElement = createReactElementSpec(
 pullquoteFields,
 ({ fields, fieldValues, errors }) => {
   return <>
     {/* We'll define our element presentation here */}
   </>
 }
)
```
In `prosemirror-elements`, we’ve defined helper components to make it easy to expose inputs and data. Let’s use the `DemoFieldWrapper` component to display an appropriate input for our `content` rich text Field - though we would provide our own component in a consuming project:
```ts
const pullquoteElement = createReactElementSpec(
 pullquoteFields,
 ({ fields, fieldValues, errors }) => {
   return (
     <div>
       <DemoFieldWrapper
         field={fields.content}
         errors={errors.content}
         headingLabel="Pullquote content"
       />
     </div>
   );
 }
);
```
We can do the same thing with our text `attribution` Field:
```ts
const pullquoteElement = createReactElementSpec(
 pullquoteFields,
 ({ fields, fieldValues, errors }) => {
   return (
     <div>
       <DemoFieldWrapper
         field={fields.content}
         errors={errors.content}
         headingLabel="Pullquote content"
       />
       <DemoFieldWrapper
         field={fields.content}
         errors={errors.content}
         headingLabel="Attribution"
       />
     </div>
   );
 }
);
```
For our `role` Field, we can make use of another React component designed to display dropdowns, `CustomDropdownView`:
```ts
const pullquoteElement = createReactElementSpec(
 pullquoteFields,
 ({ fields, fieldValues, errors }) => {
   return (
     <div>
       <DemoFieldWrapper
         field={fields.content}
         errors={errors.content}
         headingLabel="Pullquote content"
       />
       <DemoFieldWrapper
         field={fields.content}
         errors={errors.content}
         headingLabel="Attribution"
       />
       <CustomDropdownView
         field={fields.role}
         label="Role"
         errors={errors.role}
         display="inline"
       />
     </div>
   );
 }
);
```
And that’s it! Note that we don’t need to make use of all of these Fields in our component – we’re at liberty to choose whichever presentation we like.

Our pullquote doesn’t really need it, but in other contexts we might want to work with the current values of our Fields. These are exposed in our `fieldValues` prop, so to reveal the pullquote content as we typed, we could write:
```ts
const pullquoteElement = createReactElementSpec(
 pullquoteFields,
 ({ fields, fieldValues, errors }) => {
   return (
     <div>
       <DemoFieldWrapper
         field={fields.content}
         errors={errors.content}
         headingLabel="Pullquote content"
       />
       <blockquote>
         {fieldValues.content}
       </blockquote>
     </div>
   );
 }
);
```

## Fields defined by a fetched schema

Use `createDynamicField` when field definitions are not known until after the
editor has been created. It reserves a container and generic text/rich-text node
types in the initial ProseMirror schema; no editor schema rebuild is needed.

```tsx
import {
  createDynamicField,
  DynamicFieldsView,
} from "@guardian/prosemirror-elements";
import type { DynamicFieldDefinition } from "@guardian/prosemirror-elements";

const fieldDescriptions = {
  customData: createDynamicField({ absentOnEmpty: true }),
};

const fetchedDefinitions: DynamicFieldDefinition[] = [
  { id: "heading", dataType: { text: {} }, name: "Heading" },
  {
    id: "details",
    dataType: { richText: {} },
    name: "Details",
    description: "Additional information",
  },
  {
    id: "configuration",
    dataType: { text: {} },
    audience: "atom-developer",
  },
];

// Inside the element's React component, once the application has fetched definitions:
<DynamicFieldsView field={fields.customData} schema={fetchedDefinitions} />;
```

The consuming application owns HTTP requests and loading state. Pass `undefined`
while loading or when no schema is defined. The renderer displays schema errors
and renders editorial fields first, followed by atom-developer fields in a
collapsed disclosure. Fields without an `audience` are treated as editorial.
Definition order is preserved within each group. Labels use `name` (or `id`),
and rich-text children use the existing default rich-text editor.

When the schema is `undefined`, the renderer provides an editable raw text
field and saves any string without validation. An empty schema array is a
defined schema and renders no child fields. If a schema cannot be applied to
the saved value, the renderer displays the error and keeps the raw field
available for editing.

The external value remains a JSON **string**, for example:

```json
{"heading":"Example","details":"<p>Some <strong>formatted</strong> text</p>"}
```

Values are matched by `id`; text values are literal strings and rich-text values
are HTML. An optional `defaultValue` can be provided in the `text` or `richText`
configuration and is used when the saved JSON does not contain that key. Missing
keys without a default produce empty editors and are omitted from the JSON until
populated. Keys not present in the fetched schema are preserved, including
non-string values. Matching keys must contain strings. When applying a non-empty
schema, malformed JSON, non-object JSON, duplicate/empty IDs, and changing the
type of an existing field are rejected.
Removing a definition hides its editor without deleting its saved content.
An absent `customData` stays absent when `absentOnEmpty` is enabled.

For a non-React renderer, call `fields.customData.view.setSchema(definitions)`,
read its `fields` array, and use `subscribe` to observe changes (the returned
function unsubscribes). Each child exposes the usual `value`, `view`, and `update`
members, plus its `definition`. Call `setSchema` outside the NodeView render/update
cycle because it can dispatch a document transaction. The React renderer handles
this scheduling and cleanup.

**Collaboration:** the application must coordinate schema initialisation once per
shared atom and synchronize that transaction before other clients install their
definitions or begin editing. Installing missing fields inserts document nodes;
independent simultaneous initialisation is not supported. Once initialised,
text/rich-text editing uses ordinary ProseMirror content steps, not last-write-wins
JSON attribute updates. Schema installation is excluded from undo history.
Use individual child updates for editing; `view.update(json)` is a bulk replacement.
Raw edits are also bulk replacements and do not support character-level
collaboration.

The built-in `createContentAtomElement` accepts an optional second callback,
`fetchContentAtomSchema(atomType, id)`, returning
`Promise<readonly DynamicFieldDefinition[] | undefined>`. Existing one-argument
usage remains supported. The form fetches definitions when atom identity changes,
ignores stale schema responses, and reports schema-fetch failures without removing
the standard atom controls.

## Where to keep our element
By convention, we’ve defined and kept our elements in `src/elements`. Let’s add our pullquote there, in `src/elements/example-pullquote/ExamplePullquote.tsx`, and export the element we’ve just created:
```ts
export const pullquoteElement = createReactElementSpec(
  // …
```