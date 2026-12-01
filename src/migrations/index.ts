import * as migration_20260226_111056_initial_setup from './20260226_111056_initial_setup';
import * as migration_20260304_050000_add_posts_drafts from './20260304_050000_add_posts_drafts';
import * as migration_20260307_171744_sync_local_to_prod_schema from './20260307_171744_sync_local_to_prod_schema';
import * as migration_20260310_145217_add_customMetaData_field from './20260310_145217_add_customMetaData_field';
import * as migration_20260310_153133_add_description_field from './20260310_153133_add_description_field';
import * as migration_20260315_add_media_admin_sizes from './20260315_add_media_admin_sizes';
import * as migration_20260522_115238_add_tech_posts_collection from './20260522_115238_add_tech_posts_collection';
import * as migration_20260607_071847_add_passkeys_collection from './20260607_071847_add_passkeys_collection';
import * as migration_20260616_214317_add_hosted_pages_collection from './20260616_214317_add_hosted_pages_collection';
import * as migration_20261004_082418_add_api_clients from './20261004_082418_add_api_clients';
import * as migration_20261019_103452_add_tech_posts_custom_assets from './20261019_103452_add_tech_posts_custom_assets';
import * as migration_20261026_080000_add_revised_at from './20261026_080000_add_revised_at';
import * as migration_20261031_120000_add_videos_collection from './20261031_120000_add_videos_collection';
import * as migration_20261124_180000_add_markdown_render from './20261124_180000_add_markdown_render';
import * as migration_20261125_030000_add_markdown_revision from './20261125_030000_add_markdown_revision';
import * as migration_20261125_040000_add_markdown_post_manager_settings from './20261125_040000_add_markdown_post_manager_settings';
import * as migration_20261126_080000_add_mpm_openai_key from './20261126_080000_add_mpm_openai_key';
import * as migration_20261201_140000_payload_3_94_upgrade from './20261201_140000_payload_3_94_upgrade';

export const migrations = [
  {
    up: migration_20260226_111056_initial_setup.up,
    down: migration_20260226_111056_initial_setup.down,
    name: '20260226_111056_initial_setup',
  },
  {
    up: migration_20260304_050000_add_posts_drafts.up,
    down: migration_20260304_050000_add_posts_drafts.down,
    name: '20260304_050000_add_posts_drafts',
  },
  {
    up: migration_20260307_171744_sync_local_to_prod_schema.up,
    down: migration_20260307_171744_sync_local_to_prod_schema.down,
    name: '20260307_171744_sync_local_to_prod_schema',
  },
  {
    up: migration_20260310_145217_add_customMetaData_field.up,
    down: migration_20260310_145217_add_customMetaData_field.down,
    name: '20260310_145217_add_customMetaData_field',
  },
  {
    up: migration_20260310_153133_add_description_field.up,
    down: migration_20260310_153133_add_description_field.down,
    name: '20260310_153133_add_description_field',
  },
  {
    up: migration_20260315_add_media_admin_sizes.up,
    down: migration_20260315_add_media_admin_sizes.down,
    name: '20260315_add_media_admin_sizes',
  },
  {
    up: migration_20260522_115238_add_tech_posts_collection.up,
    down: migration_20260522_115238_add_tech_posts_collection.down,
    name: '20260522_115238_add_tech_posts_collection',
  },
  {
    up: migration_20260607_071847_add_passkeys_collection.up,
    down: migration_20260607_071847_add_passkeys_collection.down,
    name: '20260607_071847_add_passkeys_collection',
  },
  {
    up: migration_20260616_214317_add_hosted_pages_collection.up,
    down: migration_20260616_214317_add_hosted_pages_collection.down,
    name: '20260616_214317_add_hosted_pages_collection',
  },
  {
    up: migration_20261004_082418_add_api_clients.up,
    down: migration_20261004_082418_add_api_clients.down,
    name: '20261004_082418_add_api_clients',
  },
  {
    up: migration_20261019_103452_add_tech_posts_custom_assets.up,
    down: migration_20261019_103452_add_tech_posts_custom_assets.down,
    name: '20261019_103452_add_tech_posts_custom_assets'
  },
  {
    up: migration_20261026_080000_add_revised_at.up,
    down: migration_20261026_080000_add_revised_at.down,
    name: '20261026_080000_add_revised_at'
  },
  {
    up: migration_20261031_120000_add_videos_collection.up,
    down: migration_20261031_120000_add_videos_collection.down,
    name: '20261031_120000_add_videos_collection'
  },
  {
    up: migration_20261124_180000_add_markdown_render.up,
    down: migration_20261124_180000_add_markdown_render.down,
    name: '20261124_180000_add_markdown_render'
  },
  {
    up: migration_20261125_030000_add_markdown_revision.up,
    down: migration_20261125_030000_add_markdown_revision.down,
    name: '20261125_030000_add_markdown_revision'
  },
  {
    up: migration_20261125_040000_add_markdown_post_manager_settings.up,
    down: migration_20261125_040000_add_markdown_post_manager_settings.down,
    name: '20261125_040000_add_markdown_post_manager_settings'
  },
  {
    up: migration_20261126_080000_add_mpm_openai_key.up,
    down: migration_20261126_080000_add_mpm_openai_key.down,
    name: '20261126_080000_add_mpm_openai_key',
  },
  {
    up: migration_20261201_140000_payload_3_94_upgrade.up,
    down: migration_20261201_140000_payload_3_94_upgrade.down,
    name: '20261201_140000_payload_3_94_upgrade',
  },
];
