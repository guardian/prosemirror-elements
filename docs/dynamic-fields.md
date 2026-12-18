## Dynamic Fields

Dynamic fields are form field definitions that are not known until after 
the editor has been created. They are useful for content types that have a 
schema that is fetched from an external source, such as interactive Content Atoms.

Use `createDynamicField` when field definitions are not known on initialisation. 
It reserves a container and generic supported node types in the initial 
ProseMirror schema; no editor schema rebuild is needed.

```tsx
import {
  createDynamicField,
  DynamicFieldsView,
} from "@guardian/prosemirror-elements";
import type { DynamicFieldSchemaDefinition } from "@guardian/prosemirror-elements";

const fieldDescriptions = {
  customData: createDynamicField({ absentOnEmpty: true }),
};

const fetchedDefinitions: DynamicFieldSchemaDefinition[] = [
  { id: "heading", dataType: { text: {} }, name: "Heading", audience: "editorial" },
  {
    id: "details",
    dataType: { richText: {} },
    name: "Details",
    description: "Additional information",
    audience: "editorial",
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
collapsed disclosure. Every definition requires an `audience`.
Definition order is preserved within each group. Labels use `name` (or `id`),
and rich-text children use the existing default rich-text editor.
Definitions with unsupported data types display a field heading, and an
unsupported-field message instead of an editor; their saved values are
preserved. Malformed `text` and `richText` configurations remain errors.

When the schema is `undefined`, the renderer provides an editable raw text
field. Invalid JSON produces a warning but remains editable and is saved
unchanged. An empty value is allowed. Additional field validators supplied to
`createDynamicField` run alongside the JSON validator. An empty schema array is a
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

Use the `createRichTextPlugins` option on `createDynamicField` to supply plugins
for each dynamic rich-text editor.