# Le résultat est le même pour tous les processeurs : on construit toujours sur celui de la machine.
FROM --platform=$BUILDPLATFORM maven:3.9-eclipse-temurin-25 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src src
# Les tests ont besoin de Docker (Testcontainers) : ils se lancent à part, voir le README.
RUN mvn -B -q package -DskipTests \
 && java -Djarmode=tools -jar target/reservation-*.jar extract --layers --destination couches \
 && mv couches/application/reservation-*.jar couches/application/reservation.jar

FROM eclipse-temurin:25-jre-alpine
WORKDIR /app
RUN addgroup -S -g 10001 app && adduser -S -u 10001 -G app app
COPY --from=build /app/couches/dependencies/ ./
COPY --from=build /app/couches/spring-boot-loader/ ./
COPY --from=build /app/couches/snapshot-dependencies/ ./
COPY --from=build /app/couches/application/ ./
USER 10001
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=60 -XX:+UseSerialGC"
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "reservation.jar"]
