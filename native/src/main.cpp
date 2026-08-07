#include "trycode/project_document.hpp"
#include "trycode/runtime_host.hpp"

#include <filesystem>
#include <iostream>
#include <string_view>

namespace {

int print_failure(const trycode::Diagnostic& diagnostic) {
  std::cerr << diagnostic.to_json() << '\n';
  return 1;
}

void print_usage() {
  std::cerr << "usage: trycode_native --info | --validate <project.json> | --exercise <project.json>\n";
}

}  // namespace

int main(const int argc, const char* const argv[]) {
  trycode::RuntimeHost host;
  if (argc == 2 && std::string_view(argv[1]) == "--info") {
    std::cout << host.protocol_info().to_json() << '\n';
    return 0;
  }
  if (argc != 3) {
    print_usage();
    return 2;
  }

  const std::string_view command(argv[1]);
  if (command != "--validate" && command != "--exercise") {
    print_usage();
    return 2;
  }

  trycode::ProjectLoader loader;
  auto loaded = loader.load(std::filesystem::path(argv[2]));
  if (!loaded) return print_failure(*loaded.diagnostic);
  if (command == "--validate") {
    std::cout << "{\"valid\":true,\"legacy\":"
              << (loaded.project->legacy ? "true" : "false") << "}\n";
    return 0;
  }

  if (auto result = host.sync_project(std::move(*loaded.project)); !result) {
    return print_failure(*result.diagnostic);
  }
  if (auto result = host.load_code("-- LuaJIT integration begins in Stage 5"); !result) {
    return print_failure(*result.diagnostic);
  }
  if (auto result = host.start(); !result) return print_failure(*result.diagnostic);

  const auto& state = host.snapshot();
  std::cout << "{\"protocolVersion\":" << trycode::runtime_protocol_version
            << ",\"stage\":\"" << trycode::to_string(state.stage)
            << "\",\"active\":" << (state.active ? "true" : "false")
            << ",\"paused\":" << (state.paused ? "true" : "false")
            << ",\"generation\":" << state.generation << "}\n";
  return 0;
}

