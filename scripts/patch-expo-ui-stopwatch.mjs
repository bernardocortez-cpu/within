import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../node_modules/@expo/ui/', import.meta.url);
const packageJson = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
if (!packageJson.version.startsWith('57.')) {
  throw new Error(`Review the stopwatch patch for @expo/ui ${packageJson.version}.`);
}

async function replace(path, original, patched) {
  const url = new URL(path, root);
  const source = await readFile(url, 'utf8');
  if (source.includes(patched)) return;
  if (!source.includes(original)) {
    throw new Error(`The expected @expo/ui stopwatch integration changed in ${url.pathname}; refusing to patch an unknown implementation.`);
  }
  await writeFile(url, source.replace(original, patched));
}

await replace(
  'src/swift-ui/Text/index.tsx',
  '  date?: Date;\n\n  /**\n   * The style used to format the `date` prop.',
  '  date?: Date;\n\n  /** Starting date for an automatically updating numeric stopwatch. */\n  stopwatchStartDate?: Date;\n\n  /**\n   * The style used to format the `date` prop.'
);
await replace(
  'src/swift-ui/Text/index.tsx',
  '  date?: number;\n  dateStyle?: TextDateStyle;',
  '  date?: number;\n  stopwatchStartDate?: number;\n  dateStyle?: TextDateStyle;'
);
await replace(
  'src/swift-ui/Text/index.tsx',
  '  const { children, modifiers, date, timerInterval, pauseTime, ...restProps } = props;',
  '  const { children, modifiers, date, stopwatchStartDate, timerInterval, pauseTime, ...restProps } = props;'
);
await replace(
  'src/swift-ui/Text/index.tsx',
  '  if (date != null || timerInterval != null) {',
  '  if (date != null || stopwatchStartDate != null || timerInterval != null) {'
);
await replace(
  'src/swift-ui/Text/index.tsx',
  '        date={date ? date.getTime() : undefined}\n        timerInterval={',
  '        date={date ? date.getTime() : undefined}\n        stopwatchStartDate={stopwatchStartDate ? stopwatchStartDate.getTime() : undefined}\n        timerInterval={'
);
await replace(
  'build/swift-ui/Text/index.d.ts',
  '    date?: Date;\n    /**\n     * The style used to format the `date` prop.',
  '    date?: Date;\n    /** Starting date for an automatically updating numeric stopwatch. */\n    stopwatchStartDate?: Date;\n    /**\n     * The style used to format the `date` prop.'
);
await replace(
  'ios/TextView.swift',
  '  @Field public var date: Date?\n  @Field public var dateStyle: TextDateStyle?',
  '  @Field public var date: Date?\n  @Field public var stopwatchStartDate: Date?\n  @Field public var dateStyle: TextDateStyle?'
);
await replace(
  'ios/TextView.swift',
  '    if #available(iOS 16.0, tvOS 16.0, *),\n       let timerInterval = props.timerInterval,',
  '    if #available(iOS 18.0, tvOS 18.0, *),\n       let startDate = props.stopwatchStartDate {\n      text = Text(.currentDate, format: .stopwatch(\n        startingAt: startDate,\n        showsHours: false,\n        maxFieldCount: 2,\n        maxPrecision: .seconds(1)\n      ))\n    } else if #available(iOS 16.0, tvOS 16.0, *),\n       let timerInterval = props.timerInterval,'
);
