//go:build ignore

package main

import (
	"encoding/json/v2"
	"fmt"
	"os"
	"os/exec"
	"sort"
	"strconv"
	"strings"
)

type dependency struct {
	Name               string `json:"name"`
	Type               string `json:"type"`
	Package            string `json:"package"`
	Version            string `json:"version"`
	LicenseUrlTemplate string `json:"licenseUrlTemplate"`
}

func compareVersions(left string, right string) int {
	left = strings.SplitN(strings.TrimPrefix(left, "v"), "+", 2)[0]
	right = strings.SplitN(strings.TrimPrefix(right, "v"), "+", 2)[0]
	leftParts := strings.SplitN(left, "-", 2)
	rightParts := strings.SplitN(right, "-", 2)
	leftNumbers := strings.Split(leftParts[0], ".")
	rightNumbers := strings.Split(rightParts[0], ".")

	for i := 0; i < 3; i++ {
		leftNumber, _ := strconv.Atoi(leftNumbers[i])
		rightNumber, _ := strconv.Atoi(rightNumbers[i])

		if leftNumber != rightNumber {
			return leftNumber - rightNumber
		}
	}

	if len(leftParts) != len(rightParts) {
		return len(rightParts) - len(leftParts)
	} else if len(leftParts) == 1 {
		return 0
	}

	leftPrerelease := strings.Split(leftParts[1], ".")
	rightPrerelease := strings.Split(rightParts[1], ".")

	for i := 0; i < len(leftPrerelease) && i < len(rightPrerelease); i++ {
		if leftPrerelease[i] == rightPrerelease[i] {
			continue
		}

		leftNumber, leftErr := strconv.Atoi(leftPrerelease[i])
		rightNumber, rightErr := strconv.Atoi(rightPrerelease[i])

		if leftErr == nil && rightErr == nil {
			return leftNumber - rightNumber
		} else if leftErr == nil {
			return -1
		} else if rightErr == nil {
			return 1
		}

		return strings.Compare(leftPrerelease[i], rightPrerelease[i])
	}

	return len(leftPrerelease) - len(rightPrerelease)
}

func getGoDependencies() (map[string]string, error) {
	modules := make(map[string]string)

	// Include platform-specific production imports without including test imports.
	for _, target := range []string{"linux/amd64", "linux/arm64", "linux/arm", "windows/amd64", "windows/arm64", "darwin/amd64", "darwin/arm64", "freebsd/amd64"} {
		platform := strings.Split(target, "/")
		command := exec.Command("go", "list", "-mod=readonly", "-deps", "-f", "{{if .Module}}{{if not .Module.Main}}{{.Module.Path}} {{.Module.Version}}{{end}}{{end}}", "./ezbookkeeping.go")
		command.Env = append(os.Environ(), "GOOS="+platform[0], "GOARCH="+platform[1], "CGO_ENABLED=1")
		command.Stderr = os.Stderr
		output, err := command.Output()

		if err != nil {
			return nil, fmt.Errorf("failed to read Go production dependencies for %s: %w", target, err)
		}

		for _, line := range strings.Split(string(output), "\n") {
			fields := strings.Fields(line)

			if len(fields) == 0 {
				continue
			} else if len(fields) != 2 {
				return nil, fmt.Errorf("cannot determine the released version of Go module %s", fields[0])
			}

			modules[fields[0]] = fields[1]
		}
	}

	families := make(map[string]string)
	paths := make([]string, 0, len(modules))

	for path := range modules {
		paths = append(paths, path)
	}

	sort.Strings(paths)

	for _, path := range paths {
		family := path

		for _, separator := range []string{"/v", ".v"} {
			index := strings.LastIndex(family, separator)

			if index >= 0 {
				_, err := strconv.Atoi(family[index+len(separator):])

				if err == nil {
					family = family[:index]
				}
			}
		}

		previous, exists := families[family]

		if !exists || compareVersions(modules[path], modules[previous]) > 0 {
			families[family] = path
		}
	}

	versions := make(map[string]string, len(families))

	for _, path := range families {
		versions[path] = modules[path]
	}

	return versions, nil
}

func checkDependencies(versions map[string]string) error {
	content, err := os.ReadFile("third-party-dependencies.json")

	if err != nil {
		return err
	}

	var dependencies []dependency
	err = json.Unmarshal(content, &dependencies)

	if err != nil {
		return err
	}

	seen := make(map[string]bool)
	errors := make([]string, 0)

	for _, dependency := range dependencies {
		if dependency.Type == "npm" {
			continue
		} else if dependency.Type != "go" {
			errors = append(errors, fmt.Sprintf("Invalid dependency type: %s (%s)", dependency.Type, dependency.Name))
			continue
		}

		name := dependency.Package
		version, exists := versions[name]

		if seen[name] {
			errors = append(errors, "Duplicate entry: go:"+name)
		}

		seen[name] = true

		if !exists {
			errors = append(errors, "Not in production dependency tree: go:"+name)
			continue
		}

		if dependency.Version != version {
			errors = append(errors, fmt.Sprintf("Version mismatch: go:%s (listed %s, expected %s)", name, dependency.Version, version))
		}

		if !strings.Contains(dependency.LicenseUrlTemplate, "{version}") {
			errors = append(errors, "Missing versioned licenseUrlTemplate for "+name)
		}
	}

	for name := range versions {
		if !seen[name] {
			errors = append(errors, "Missing from third-party-dependencies.json: go:"+name)
		}
	}

	if len(errors) > 0 {
		sort.Strings(errors)
		return fmt.Errorf("%s", strings.Join(errors, "\n"))
	}

	fmt.Println("Backend third-party dependency list and versions match the production dependency tree.")
	return nil
}

func run() error {
	if len(os.Args) != 2 || (os.Args[1] != "check" && os.Args[1] != "tree") {
		return fmt.Errorf("usage: go run third-party-dependencies.go <check|tree>")
	}

	versions, err := getGoDependencies()

	if err != nil {
		return err
	}

	if os.Args[1] == "tree" {
		content, err := json.Marshal(versions)

		if err != nil {
			return err
		}

		fmt.Println(string(content))
		return nil
	} else if os.Args[1] == "check" {
		return checkDependencies(versions)
	} else {
		return fmt.Errorf("usage: go run third-party-dependencies.go <check|tree>")
	}
}

func main() {
	err := run()

	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
