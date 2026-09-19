import { defu } from 'defu';
import AsuraScansScraper from './asura.ts';
import ToonilyScraper from './toonily.ts';
import MangaGGScraper from './mangagg.ts';
import MangaFireScraper from './mangafire.ts';
import DemonicScansScraper from './demonic.ts';
import VortexScansScraper from './vortex.ts';
import { Providers, ProviderType } from '@manverse/core';
import {
  AsuraScansConfigSchema,
  MangaGGConfigSchema,
  MangaFireConfigSchema,
  ToonilyConfigSchema,
  DemonicScansConfigSchema,
  VortexScansConfigSchema,
} from '../config/types.ts';
import type IScraper from './scraper.ts';
import { asuraScansConfig } from '../config/asura.config.ts';
import { toonilyConfig } from '../config/toonily.config.ts';
import { mangaggConfig } from '../config/mangagg.config.ts';
import { mangafireConfig } from '../config/mangafire.config.ts';
import { demonicScansConfig } from '../config/demonic.config.ts';
import { vortexScansConfig } from '../config/vortex.config.ts';

const ScraperRegistry = {
  [Providers.AsuraScans]: {
    schema: AsuraScansConfigSchema,
    class: AsuraScansScraper,
    defaultConfig: asuraScansConfig,
  },
  [Providers.Toonily]: {
    schema: ToonilyConfigSchema,
    class: ToonilyScraper,
    defaultConfig: toonilyConfig,
  },
  [Providers.MangaGG]: {
    schema: MangaGGConfigSchema,
    class: MangaGGScraper,
    defaultConfig: mangaggConfig,
  },
  [Providers.MangaFire]: {
    schema: MangaFireConfigSchema,
    class: MangaFireScraper,
    defaultConfig: mangafireConfig,
  },
  [Providers.DemonicScans]: {
    schema: DemonicScansConfigSchema,
    class: DemonicScansScraper,
    defaultConfig: demonicScansConfig,
  },
  [Providers.VortexScans]: {
    schema: VortexScansConfigSchema,
    class: VortexScansScraper,
    defaultConfig: vortexScansConfig,
  },
} as const;

export default class ScraperFactory {
  static createScraper(provider: ProviderType, config?: unknown): IScraper {
    const entry = ScraperRegistry[provider];

    if (!entry) {
      throw new Error(`Scraper provider '${provider}' is not registered.`);
    }

    // Merge user config with defaults (defu handles undefined gracefully)
    const mergedConfig = defu(config as Record<string, unknown>, entry.defaultConfig);

    // Set provider name
    if (typeof mergedConfig === 'object' && mergedConfig !== null) {
      mergedConfig.name = provider;
    }

    // Validate configuration
    const parseResult = entry.schema.safeParse(mergedConfig);

    if (!parseResult.success) {
      throw new Error(`Invalid configuration for ${provider}`);
    }

    // The registry unions six scraper classes with distinct config types; the
    // constructor is narrowed through a cast because TS cannot distribute the
    // union across `new`.
    const Ctor = entry.class as unknown as new (config: unknown) => IScraper;
    return new Ctor(parseResult.data);
  }
}
