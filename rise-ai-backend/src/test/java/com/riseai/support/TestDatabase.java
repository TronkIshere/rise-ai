package com.riseai.support;

import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * The MySQL server the integration tests use: a container, or the server named by TEST_MYSQL_ADDRESS (host:port, root without a
 * password) on a machine without Docker. That server must be disposable, because the tests create and change databases in it,
 * and it must hold no data from an earlier run.
 */
public record TestDatabase(String address, String username, String password) {

    static TestDatabase start() {
        String address = System.getenv("TEST_MYSQL_ADDRESS");
        if (address != null && !address.isBlank()) {
            return new TestDatabase(address, "root", "");
        }
        MySQLContainer<?> container = new MySQLContainer<>(DockerImageName.parse("mysql:8.4")).withCommand("--log-bin-trust-function-creators=1");
        container.start();
        return new TestDatabase(container.getHost() + ":" + container.getMappedPort(MySQLContainer.MYSQL_PORT), "root", container.getPassword());
    }

    public String url(String database) {
        return "jdbc:mysql://" + address + "/" + database + "?createDatabaseIfNotExist=true&allowPublicKeyRetrieval=true&useSSL=false";
    }
}
