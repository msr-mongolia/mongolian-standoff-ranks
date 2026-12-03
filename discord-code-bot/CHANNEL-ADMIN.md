# MSR channel administration (optional)

This module is disabled by default. It does not change existing channels or permissions on startup. Deploy the existing Node bot on its authorized host with its existing secret configuration, then explicitly enable `MSR_CHANNEL_ADMIN_ENABLED=true`. The guild is fixed to MSR Mongolia (`1568348065595785316`). The guild owner can administer channels; additional administrators must have Manage Channels and their exact Discord IDs must be configured in `MSR_CHANNEL_ADMIN_IDS` on the host. Never put tokens in chat, Git, or command arguments.

Commands are registered only in the MSR guild, not globally. All responses are private to the invoking administrator.

* `/msr-channels list` — inventory of channel names and IDs.
* `/msr-channels market` — add missing Gold Market channels.
* `/msr-channels category name:...` — create a category.
* `/msr-channels tournament name:sps category:...` — add missing tournament channels to an explicitly selected existing category.
* `/msr-channels create name:... category:...` — create a text channel.
* `/msr-channels rename channel:... name:...` — rename an existing channel.
* `/msr-channels position channel:... position:...` — reorder without changing categories.

No deletion, permission editing, role assignment, cross-category moves or bulk replacement. Existing IDs and messages are preserved. Before creating a tournament template, inspect the inventory and account for any existing custom channel names so that semantically equivalent channels are not duplicated. After an error, list again before repeating a command. New channel categories use Discord's normal permissions; review them before posting sensitive information.

Activation requires the existing running Discord bot host. Do not deploy this through the ticket/result sync function or reuse its invocation token for administration.
