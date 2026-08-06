using TryCode.Native;

ApplicationConfiguration.Initialize();

var options = LaunchOptions.Parse(args);
Application.Run(new MainWindow(options));

