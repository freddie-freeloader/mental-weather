module Animal exposing (Msg(..), update, view)

import Html exposing (Html, button, div, h2, h3, h4, p, span, text)
import Html.Attributes exposing (attribute, class, type_)
import Html.Events exposing (onClick)
import Intent
import Json.Encode as Encode
import PansyMark
import World exposing (Animal, AnimalItem)


type Msg
    = TogglePreview
    | Prev
    | Next
    | Random
    | Choose String


update : Int -> Maybe Int -> Msg -> ( Maybe Int, Maybe Encode.Value )
update count preview msg =
    case msg of
        TogglePreview ->
            ( if preview == Nothing then
                Just 0

              else
                Nothing
            , Nothing
            )

        Prev ->
            ( Just (wrap count (index preview - 1)), Nothing )

        Next ->
            ( Just (wrap count (index preview + 1)), Nothing )

        Random ->
            ( preview, Just (Intent.tag "random" [ ( "count", Encode.int count ) ]) )

        Choose id ->
            ( Nothing, Just (Intent.tag "archetype" [ ( "id", Encode.string id ) ]) )


index : Maybe Int -> Int
index preview =
    Maybe.withDefault 0 preview


wrap : Int -> Int -> Int
wrap count value =
    if count <= 0 then
        0

    else
        modBy count (value + count)


view : World.World -> Maybe Int -> Html Msg
view world preview =
    let
        animal =
            world.animal

        mode =
            preview /= Nothing
    in
    div [ attribute "data-testid" "animal-card" ]
        [ picker world
        , case shown animal preview of
            Nothing ->
                div [ class "placeholder" ]
                    [ PansyMark.view
                    , p [ class "quiet" ] [ text animal.placeholder ]
                    ]

            Just item ->
                div [ class "letter-card likeness" ]
                    [ span [ class "wax-dot", attribute "aria-hidden" "true" ] []
                    , div [ class "likeness-body" ]
                        [ h2 [] [ text animal.cardTitle ]
                        , if mode then
                            span [ class "chip" ] [ text "Preview" ]

                          else
                            text ""
                        , p [ class "likeness-emoji" ] [ text item.emoji ]
                        , h3 [] [ text item.name ]
                        , p [] [ text item.message ]
                        , p [ class "quiet italic" ] [ text item.description ]
                        , h4 [] [ text "Today's scores" ]
                        , div [ class "chips" ]
                            [ chip "Energy" item.energy
                            , chip "Mood" item.mood
                            , chip "Cognitive" item.cognitive
                            , chip "Social" item.social
                            , chip "Anxiety" item.anxiety
                            ]
                        , if mode then
                            div [ class "row center" ]
                                [ button [ type_ "button", class "btn", onClick Prev ] [ text "Previous" ]
                                , button [ type_ "button", class "btn", onClick Random ] [ text "Random" ]
                                , button [ type_ "button", class "btn", onClick Next ] [ text "Next" ]
                                ]

                          else
                            text ""
                        , p [ class "quiet" ]
                            [ text
                                (if mode then
                                    "Preview: " ++ String.fromInt (index preview + 1) ++ " of " ++ String.fromInt (List.length animal.items)

                                 else
                                    animal.noted
                                )
                            ]
                        ]
                    ]
        , div [ class "center" ]
            [ button [ type_ "button", class "btn", attribute "data-testid" "preview-toggle", onClick TogglePreview ]
                [ text
                    (if mode then
                        "Close preview"

                     else
                        animal.previewLabel
                    )
                ]
            ]
        ]


shown : Animal -> Maybe Int -> Maybe AnimalItem
shown animal preview =
    case preview of
        Just cursor ->
            List.drop cursor animal.items |> List.head

        Nothing ->
            animal.saved


picker : World.World -> Html Msg
picker world =
    div [ class "set-picker", attribute "data-testid" "archetype-set", attribute "role" "group", attribute "aria-label" "Archetype set" ]
        [ p [] [ text "A likeness for today" ]
        , p [ class "quiet" ] [ text "Saved on this device. History uses this set." ]
        , div [ class "row center" ]
            (List.map (setButton world.setId) world.sets)
        ]


setButton : String -> World.SetOption -> Html Msg
setButton current option =
    let
        selected =
            option.id == current
    in
    button
        [ type_ "button"
        , class
            (if selected then
                "btn btn-primary"

             else
                "btn"
            )
        , attribute "aria-pressed"
            (if selected then
                "true"

             else
                "false"
            )
        , attribute "data-testid" ("archetype-set-" ++ option.id)
        , onClick (Choose option.id)
        ]
        [ text (option.emoji ++ " " ++ option.label) ]


chip : String -> String -> Html msg
chip label value =
    span [ class "chip" ] [ text (label ++ ": " ++ value) ]
